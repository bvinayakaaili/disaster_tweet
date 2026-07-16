import logging
from app.core.config import settings
from app.services.simulator import simulator
from app.services.news_ingestion import news_ingestion_service

logger = logging.getLogger("ingestion_manager")

class IngestionManager:
    def __init__(self):
        self.mode = "simulation"

    def startup(self):
        # Starts default mode based on configuration
        if settings.NEWS_MODE_ENABLED and (settings.NEWS_API_KEY or settings.GNEWS_API_KEY):
            logger.info("[Ingestion Manager] Starting up in Multi-Source News/GNews Mode.")
            self.set_mode("newsapi")
        else:
            logger.info("[Ingestion Manager] Starting up in Simulation Mode.")
            self.set_mode("simulation")

    def get_mode(self) -> str:
        return self.mode

    def set_mode(self, new_mode: str) -> bool:
        if new_mode == "newsapi":
            if not settings.NEWS_API_KEY and not settings.GNEWS_API_KEY:
                logger.warning("[Ingestion Manager] Attempted to enable news/gnews mode, but neither API key is configured.")
                # Fallback to simulation
                self.mode = "simulation"
                news_ingestion_service.stop()
                if settings.SIMULATION_ACTIVE:
                    simulator.start()
                return False
            
            logger.info("[Ingestion Manager] Switching to NewsAPI Ingestion Mode.")
            self.mode = "newsapi"
            simulator.stop()
            news_ingestion_service.start()
            return True
        else:
            logger.info("[Ingestion Manager] Switching to Simulation Ingestion Mode.")
            self.mode = "simulation"
            news_ingestion_service.stop()
            # In simulation mode, start simulator
            simulator.start()
            return True

ingestion_manager = IngestionManager()
