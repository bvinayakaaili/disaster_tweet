import os
from typing import List, Optional

try:
    from pydantic_settings import BaseSettings
except ImportError:
    from pydantic import BaseSettings

def load_news_api_key() -> str:
    # 1. Check environment variable first
    env_key = os.getenv("NEWS_API_KEY")
    if env_key:
        return env_key
    
    # 2. Fallback to newsapi.config in the root backend directory
    try:
        config_path = os.path.join(
            os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
            "newsapi.config"
        )
        if os.path.exists(config_path):
            with open(config_path, "r") as f:
                content = f.read().strip()
                import re
                match = re.search(r'NEWSAPI\s*=\s*["\']?([^"\']+)["\']?', content)
                if match:
                    return match.group(1)
    except Exception as e:
        print(f"Error loading newsapi.config: {e}")
    return ""

def load_gnews_api_key() -> str:
    # 1. Check environment variable first
    env_key = os.getenv("GNEWS_API_KEY")
    if env_key:
        return env_key
    
    # 2. Fallback to newsapi.config in the root backend directory
    try:
        config_path = os.path.join(
            os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
            "newsapi.config"
        )
        if os.path.exists(config_path):
            with open(config_path, "r") as f:
                content = f.read().strip()
                import re
                match = re.search(r'GNEWSAPI\s*=\s*["\']?([^"\']+)["\']?', content)
                if match:
                    return match.group(1)
    except Exception as e:
        print(f"Error loading newsapi.config for GNEWSAPI: {e}")
    return ""

class Settings(BaseSettings):
    PROJECT_NAME: str = "Real-Time Multi-Modal Crisis Intelligence Engine"
    API_V1_STR: str = "/api/v1"
    
    # Security
    SECRET_KEY: str = os.getenv("SECRET_KEY", "crisis_super_secret_key_change_me_in_production_123456789")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 1 day

    # Databases & Caching
    # Fallback to local SQLite if PostgreSQL is not configured
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./crisis_intelligence.db")
    REDIS_URL: Optional[str] = os.getenv("REDIS_URL", None)

    # WebSockets and Streaming Simulation
    WS_HEARTBEAT_INTERVAL: float = 30.0
    SIMULATION_INTERVAL: float = 4.0  # seconds between simulated tweets
    SIMULATION_ACTIVE: bool = True

    # AI/ML Configuration
    # Set to False to try loading real HuggingFace & PyTorch models
    MOCK_AI_MODELS: bool = False
    DBSCAN_EPS: float = 0.35
    DBSCAN_MIN_SAMPLES: int = 2
    ALERT_CONFIDENCE_THRESHOLD: float = 0.65

    # NewsAPI Configuration
    NEWS_API_KEY: str = load_news_api_key()
    NEWS_MODE_ENABLED: bool = True
    NEWS_REFRESH_INTERVAL: int = 300
    NEWS_QUERY: str = "flood OR fire OR earthquake OR hurricane OR cyclone OR wildfire OR disaster"

    # GNews Configuration
    GNEWS_API_KEY: str = load_gnews_api_key()

    class Config:
        case_sensitive = True

settings = Settings()

