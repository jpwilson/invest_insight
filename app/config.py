from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    # Tier 1: Free
    census_api_key: str = ""

    # Tier 2: Enhanced (optional)
    google_places_api_key: Optional[str] = None
    here_api_key: Optional[str] = None
    mapbox_api_key: Optional[str] = None
    foursquare_api_key: Optional[str] = None

    # App
    database_url: str = "sqlite+aiosqlite:///./data/invest_insight.db"
    log_level: str = "info"

    @property
    def tier(self) -> int:
        """Determine the active tier based on which API keys are configured."""
        if self.google_places_api_key or self.here_api_key:
            return 2
        if self.census_api_key:
            return 1
        return 0

    @property
    def has_census(self) -> bool:
        return bool(self.census_api_key)

    @property
    def has_google_places(self) -> bool:
        return bool(self.google_places_api_key)

    @property
    def has_here(self) -> bool:
        return bool(self.here_api_key)

    model_config = {"env_file": ".env", "env_file_encoding": "utf-8"}


settings = Settings()
