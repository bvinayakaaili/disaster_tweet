import logging
import urllib.parse
import httpx
from typing import List, Dict, Any
from app.core.config import settings

logger = logging.getLogger("gnews_ingestion")

async def fetch_gnews_articles(client: httpx.AsyncClient) -> List[Dict[str, Any]]:
    """
    Queries GNews Search endpoint for crisis-related articles.
    Normalizes GNews articles into standard NewsAPI dictionary format.
    """
    api_key = settings.GNEWS_API_KEY
    if not api_key:
        logger.warning("[GNews Ingestion] GNEWS_API_KEY is missing. Skipping GNews ingestion.")
        return []

    # Disaster keywords for Boolean OR search query
    query = (
        "flood OR fire OR wildfire OR earthquake OR cyclone OR storm OR "
        "hurricane OR landslide OR explosion OR \"building collapse\" OR tsunami OR disaster"
    )
    
    params = {
        "q": query,
        "lang": "en",
        "max": 100,  # Max allowed by GNews API search
        "sortBy": "publishedAt",
        "apikey": api_key
    }
    
    url = f"https://gnews.io/api/v4/search?{urllib.parse.urlencode(params)}"
    
    try:
        headers = {"User-Agent": "CrisisIntelligenceEngine/1.0"}
        resp = await client.get(url, headers=headers, timeout=15.0)
        
        if resp.status_code != 200:
            logger.error(f"[GNews Ingestion] GNews API returned status code {resp.status_code}: {resp.text}")
            return []
            
        data = resp.json()
        articles = data.get("articles", [])
        
        normalized = []
        for art in articles:
            # Safely get source
            src_info = art.get("source") or {}
            source_obj = {
                "name": src_info.get("name") or "GNews"
            }
            
            # Map "image" to both "image" and "urlToImage" for pipeline compatibility
            image_url = art.get("image") or None
            
            norm_art = {
                "title": art.get("title") or "",
                "description": art.get("description") or "",
                "content": art.get("content") or "",
                "url": art.get("url") or "",
                "publishedAt": art.get("publishedAt") or "",
                "source": source_obj,
                "urlToImage": image_url,
                "image": image_url,
                "source_type": "GNews"
            }
            normalized.append(norm_art)
            
        return normalized
    except Exception as e:
        logger.error(f"[GNews Ingestion] Exception occurred while fetching from GNews: {e}", exc_info=True)
        return []
