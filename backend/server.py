"""Entry point: uvicorn server:app --port 8000"""
import logging
import os
from pathlib import Path

from dotenv import load_dotenv

from sentinel.api import create_app
from sentinel.settings import Settings
from sentinel.store import Store

load_dotenv(Path(__file__).parent / ".env")
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")

settings = Settings.from_env(os.environ)
app = create_app(settings, Store(settings.database_url))
