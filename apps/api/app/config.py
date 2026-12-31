from datetime import date
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=(".env", "../../.env"), extra="ignore")

    database_url: str = "postgresql://zara:zara@localhost:5432/zara_hatke"
    environment: str = "development"
    launch_date: date = date(2026, 12, 29)  # the day of challenge number 1
    session_days: int = 180
    # Mobile networks and hostels put hundreds of players behind one address.
    guests_per_ip_hour: int = 1000
    trust_proxy: bool = False  # read the client IP from X-Forwarded-For

    lead_in_seconds: float = 2.0  # time for the question to appear before the clock starts
    network_grace_seconds: float = 1.5

    # Each integration stays off while its settings are empty.
    supabase_url: str = ""
    supabase_jwt_secret: str = ""  # only for projects still on the legacy shared secret
    ai_api_key: str = ""
    ai_base_url: str = "https://api.openai.com/v1"
    ai_model: str = ""
    ai_timeout_seconds: float = 6.0
    ai_min_confidence: float = 0.85
    admin_token: str = ""
    api_proxy_secret: str = ""

    @property
    def secure_cookies(self) -> bool:
        return self.environment == "production"

    @property
    def ai_enabled(self) -> bool:
        return bool(self.ai_api_key and self.ai_model)


@lru_cache
def settings() -> Settings:
    return Settings()
