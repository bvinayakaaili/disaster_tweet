import asyncio
import logging
import urllib.parse
import httpx
import uuid
import os
from datetime import datetime, timezone
from typing import List, Dict, Any, Optional, Tuple
from sqlalchemy.orm import Session
from app.db.session import SessionLocal
from app.db.models import ProcessedArticle
from app.services.simulator import simulator
from app.core.config import settings
from app.services.gnews_ingestion import fetch_gnews_articles

logger = logging.getLogger("news_ingestion")

async def download_image(url: str, title: str = "", description: str = "") -> Optional[str]:
    """
    Downloads an image from the given URL and saves it to static/uploads.
    Returns the saved unique filename if successful, otherwise None.
    """
    if not url:
        return None
    try:
        os.makedirs(os.path.join("static", "uploads"), exist_ok=True)
        
        # Determine extension from url
        ext = ".jpg"
        lower_url = url.lower()
        if ".png" in lower_url:
            ext = ".png"
        elif ".jpeg" in lower_url:
            ext = ".jpeg"
        elif ".webp" in lower_url:
            ext = ".webp"
        elif ".gif" in lower_url:
            ext = ".gif"
            
        # Determine crisis keyword for mock CV compatibility
        text_for_keyword = f"{title} {description} {lower_url}".lower()
        keyword = "normal"
        
        # Check flood keywords
        if any(w in text_for_keyword for w in ["flood", "deluge", "inundation", "submerged", "overflow", "monsoon", "water level"]):
            keyword = "flood"
        # Check fire keywords
        elif any(w in text_for_keyword for w in ["fire", "smoke", "blaze", "flame", "burning", "wildfire", "conflagration"]):
            keyword = "fire"
        # Check earthquake keywords
        elif any(w in text_for_keyword for w in ["earthquake", "quake", "seismic", "tremor", "landslide", "collapse", "rubble"]):
            keyword = "earthquake"
        # Check hurricane/storm keywords
        elif any(w in text_for_keyword for w in ["hurricane", "storm", "cyclone", "tsunami", "typhoon", "tornado", "gale", "winds"]):
            keyword = "hurricane"
            
        unique_filename = f"downloaded_{keyword}_{uuid.uuid4()}{ext}"
        dest_path = os.path.join("static", "uploads", unique_filename)
        
        async with httpx.AsyncClient(timeout=10.0, follow_redirects=True) as client:
            headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}
            resp = await client.get(url, headers=headers)
            if resp.status_code == 200:
                with open(dest_path, "wb") as f:
                    f.write(resp.content)
                logger.info(f"Downloaded image: {url} -> {unique_filename}")
                return unique_filename
    except Exception as e:
        logger.error(f"Failed to download image from {url}: {e}")
    return None

def choose_better_article(art1: dict, art2: dict) -> dict:
    """
    Selects the better article between two duplicates based on:
    1. Image presence
    2. Content length
    3. Description length
    """
    img1 = art1.get("image") or art1.get("urlToImage")
    img2 = art2.get("image") or art2.get("urlToImage")
    
    if img1 and not img2:
        return art1
    if img2 and not img1:
        return art2
        
    len_content1 = len(art1.get("content") or "")
    len_content2 = len(art2.get("content") or "")
    if len_content1 != len_content2:
        return art1 if len_content1 > len_content2 else art2
        
    len_desc1 = len(art1.get("description") or "")
    len_desc2 = len(art2.get("description") or "")
    if len_desc1 != len_desc2:
        return art1 if len_desc1 > len_desc2 else art2
        
    return art1

def merge_articles(newsapi_articles: list, gnews_articles: list) -> list:
    """
    Merges GNews and NewsAPI lists of articles, removing duplicates.
    Duplicate priority:
    1. Same URL
    2. Same title (case-insensitive)
    """
    combined = []
    for art in newsapi_articles:
        art_norm = art.copy()
        if "urlToImage" in art_norm and "image" not in art_norm:
            art_norm["image"] = art_norm["urlToImage"]
        elif "image" in art_norm and "urlToImage" not in art_norm:
            art_norm["urlToImage"] = art_norm["image"]
        combined.append(art_norm)

    for art in gnews_articles:
        art_norm = art.copy()
        if "image" in art_norm and "urlToImage" not in art_norm:
            art_norm["urlToImage"] = art_norm["image"]
        elif "urlToImage" in art_norm and "image" not in art_norm:
            art_norm["image"] = art_norm["urlToImage"]
        combined.append(art_norm)

    merged = []
    skipped_count = 0
    
    for art in combined:
        url = art.get("url")
        title = (art.get("title") or "").strip().lower()
        
        dup_idx = -1
        for idx, existing in enumerate(merged):
            existing_url = existing.get("url")
            existing_title = (existing.get("title") or "").strip().lower()
            
            if (url and existing_url and url == existing_url) or (title and existing_title and title == existing_title):
                dup_idx = idx
                break
                
        if dup_idx == -1:
            merged.append(art)
        else:
            existing = merged[dup_idx]
            better = choose_better_article(existing, art)
            merged[dup_idx] = better
            skipped_count += 1
            
    logger.info(f"Skipped {skipped_count} duplicates")
    return merged

async def fetch_newsapi(client: httpx.AsyncClient) -> List[Dict[str, Any]]:
    """
    Asynchronously queries NewsAPI everything endpoint.
    """
    api_key = settings.NEWS_API_KEY
    if not api_key:
        logger.warning("[NewsAPI Ingestion] NEWS_API_KEY is missing. Skipping NewsAPI ingestion.")
        return []

    query = settings.NEWS_QUERY
    params = {
        "q": query,
        "apiKey": api_key,
        "pageSize": 20,
        "sortBy": "publishedAt"
    }
    url = f"https://newsapi.org/v2/everything?{urllib.parse.urlencode(params)}"
    
    try:
        headers = {"User-Agent": "CrisisIntelligenceEngine/1.0"}
        resp = await client.get(url, headers=headers, timeout=15.0)
        
        if resp.status_code != 200:
            logger.error(f"[NewsAPI Ingestion] NewsAPI returned status code {resp.status_code}: {resp.text}")
            return []
            
        data = resp.json()
        if data.get("status") != "ok":
            logger.error(f"[NewsAPI Ingestion] NewsAPI returned error: {data.get('message')}")
            return []
            
        articles = data.get("articles", [])
        
        normalized = []
        for art in articles:
            src_info = art.get("source") or {}
            source_obj = {
                "name": src_info.get("name") or "NewsAPI"
            }
            norm_art = {
                "title": art.get("title") or "",
                "description": art.get("description") or "",
                "content": art.get("content") or "",
                "url": art.get("url") or "",
                "publishedAt": art.get("publishedAt") or "",
                "source": source_obj,
                "urlToImage": art.get("urlToImage") or None,
                "image": art.get("urlToImage") or None,
                "source_type": "NewsAPI"
            }
            normalized.append(norm_art)
            
        return normalized
    except Exception as e:
        logger.error(f"[NewsAPI Ingestion] Exception occurred fetching from NewsAPI: {e}", exc_info=True)
        return []

class NewsAPIIngestionService:
    def __init__(self):
        self.is_running = False
        self.task = None
        self.last_refresh_time = None
        self.articles_processed = 0

    def start(self) -> bool:
        if not settings.NEWS_API_KEY and not settings.GNEWS_API_KEY:
            logger.warning("[Ingestion Service] Cannot start. Neither NEWS_API_KEY nor GNEWS_API_KEY is configured.")
            return False
        if not self.is_running:
            self.is_running = True
            self.task = asyncio.create_task(self.run_loop())
            logger.info("[Ingestion Service] Started news ingestion loop.")
        return True

    def stop(self):
        if self.is_running:
            self.is_running = False
            if self.task:
                self.task.cancel()
            logger.info("[Ingestion Service] Stopped news ingestion.")

    async def run_loop(self):
        try:
            # Short wait on startup to let system stabilize
            await asyncio.sleep(2)
            while self.is_running:
                try:
                    await self.fetch_and_process_news()
                except Exception as e:
                    logger.error(f"[Ingestion Service] Error in fetch_and_process_news: {e}", exc_info=True)
                
                # Poll every NEWS_REFRESH_INTERVAL seconds
                await asyncio.sleep(settings.NEWS_REFRESH_INTERVAL)
        except asyncio.CancelledError:
            pass

    async def fetch_and_process_news(self):
        has_newsapi = bool(settings.NEWS_API_KEY)
        has_gnews = bool(settings.GNEWS_API_KEY)

        if not has_newsapi and not has_gnews:
            logger.warning("[Ingestion Service] Neither API key is configured. Skipping cycle.")
            return

        async with httpx.AsyncClient(timeout=15.0) as client:
            tasks = []
            if has_newsapi:
                tasks.append(fetch_newsapi(client))
            else:
                async def dummy_news(): return []
                tasks.append(dummy_news())

            if has_gnews:
                tasks.append(fetch_gnews_articles(client))
            else:
                async def dummy_gnews(): return []
                tasks.append(dummy_gnews())

            results = await asyncio.gather(*tasks, return_exceptions=True)

        newsapi_articles = []
        gnews_articles = []

        if has_newsapi:
            res_news = results[0]
            if isinstance(res_news, Exception):
                logger.error(f"[NewsAPI Ingestion] Error occurred during fetch: {res_news}")
            else:
                newsapi_articles = res_news

        if has_gnews:
            res_gnews = results[1]
            if isinstance(res_gnews, Exception):
                logger.error(f"[GNews Ingestion] Error occurred during fetch: {res_gnews}")
            else:
                gnews_articles = res_gnews

        # Requirement Logging:
        # Fetched 25 NewsAPI articles
        # Fetched 18 GNews articles
        logger.info(f"Fetched {len(newsapi_articles)} NewsAPI articles")
        logger.info(f"Fetched {len(gnews_articles)} GNews articles")

        # Merge results and deduplicate
        merged = merge_articles(newsapi_articles, gnews_articles)
        # Merged into 34 unique articles
        logger.info(f"Merged into {len(merged)} unique articles")

        db = SessionLocal()
        try:
            for article in merged:
                url = article.get("url")
                if not url:
                    continue

                # Prevent duplicate article processing
                existing = db.query(ProcessedArticle).filter(ProcessedArticle.article_url == url).first()
                if existing:
                    continue

                # Parse published_at
                published_at_str = article.get("publishedAt")
                published_at = None
                if published_at_str:
                    try:
                        cleaned_str = published_at_str.replace("Z", "+00:00")
                        published_at = datetime.fromisoformat(cleaned_str)
                    except Exception:
                        published_at = None

                # Record in processed_articles table
                processed = ProcessedArticle(
                    article_url=url,
                    published_at=published_at,
                    created_at=datetime.now(timezone.utc)
                )
                db.add(processed)
                db.commit()

                # Convert articles into the same internal format currently used by simulator posts
                title = article.get("title") or ""
                description = article.get("description") or ""
                content = article.get("content") or ""
                post_text = f"{title}\n{description}\n{content}".strip()
                if not post_text:
                    continue

                # Process image if exists (download and store it)
                image_url = article.get("image") or article.get("urlToImage")
                image_filename = None
                if image_url:
                    image_filename = await download_image(image_url, title, description)

                # Send articles into the existing ingest_and_process_post() pipeline
                source_name = (article.get("source") or {}).get("name") or "NewsAPI"
                await simulator.ingest_and_process_post(
                    db=db,
                    text=post_text,
                    username=source_name,
                    source=article.get("source_type") or "NewsAPI",
                    image_filename=image_filename,
                    latitude=None,
                    longitude=None,
                    location_name=None
                )
                
                self.articles_processed += 1

            self.last_refresh_time = datetime.now(timezone.utc)
        finally:
            db.close()

news_ingestion_service = NewsAPIIngestionService()
