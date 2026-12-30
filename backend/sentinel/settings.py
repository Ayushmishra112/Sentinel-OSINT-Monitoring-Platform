"""Every setting comes from the environment. Anything that needs an account is empty by
default, and the source that needs it reports "not configured" until you fill it in."""
from dataclasses import dataclass, fields
from pathlib import Path
from typing import Mapping

DEFAULT_DATABASE = f"sqlite:///{Path(__file__).resolve().parents[1] / 'data' / 'sentinel.db'}"
DEFAULT_MODEL = "gemini-3.5-flash-lite"


@dataclass(frozen=True)
class Settings:
    data_mode: str = "sample"  # "sample" or "live"
    database_url: str = DEFAULT_DATABASE
    cors_origins: str = ""
    news_from: str = "files"  # "files" (GDELT's 15-minute files) or "api" (its search API)
    gdelt_files_url: str = "https://storage.googleapis.com/data.gdeltproject.org/gdeltv2"
    # accounts and keys: leave empty until you have them
    firms_map_key: str = ""
    cloudflare_api_token: str = ""
    reliefweb_appname: str = ""
    acled_email: str = ""
    acled_password: str = ""
    opensky_client_id: str = ""
    opensky_client_secret: str = ""
    gemini_api_key: str = ""
    gemini_model: str = DEFAULT_MODEL
    alert_webhook_url: str = ""
    # limits
    rate_limit_per_minute: int = 120
    llm_daily_cap: int = 50

    @classmethod
    def from_env(cls, env: Mapping[str, str]) -> "Settings":
        values = {}
        for field in fields(cls):
            raw = (env.get(field.name.upper()) or "").strip()
            if raw:
                values[field.name] = int(raw) if field.type in (int, "int") else raw
        return cls(**values)

    @property
    def live(self) -> bool:
        return self.data_mode.lower() == "live"

    def allowed_origins(self):
        origins = [o.strip().rstrip("/") for o in self.cors_origins.split(",") if o.strip()]
        return origins or ["http://localhost:3000", "http://127.0.0.1:3000"]
