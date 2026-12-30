"""What every collector shares: its description, its inputs and a polite HTTP client."""
import time
from dataclasses import dataclass, field
from datetime import datetime
from typing import Callable, List
from urllib.parse import urlparse


class BadReply(ValueError):
    """A reply that cannot be used. The message is ours, so it is safe to store and show."""


@dataclass
class Result:
    items: List[dict] = field(default_factory=list)  # external_id, region, kind, title, url, occurred_at, value, meta
    counts: List[tuple] = field(default_factory=list)  # (region, time, value)
    mentions: List[dict] = field(default_factory=list)  # url, at, entities
    saved: int = 0  # rows a collector has already stored itself, for the run record


@dataclass
class Context:
    settings: object
    http: object
    now: datetime
    store: object
    backfill_days: int = None  # None: decide from what is already stored


@dataclass(frozen=True)
class Collector:
    name: str
    label: str
    family: str  # independent kinds of evidence are counted by family
    requires: tuple  # settings that must be filled in
    every_minutes: int
    credit: str
    url: str
    licence: str
    fetch: Callable


TRIES = 4
BUSY = (429, 500, 502, 503, 504)  # worth asking again; other refusals are not


class Http:
    """requests with timeouts, retries and a minimum gap between calls to the same host."""

    MIN_GAP = {"api.gdeltproject.org": 6.0, "api.reliefweb.int": 1.0, "firms.modaps.eosdis.nasa.gov": 1.0}

    def __init__(self):
        import requests

        self.session = requests.Session()
        self.session.headers["User-Agent"] = "sentinel-collector"
        self.last = {}

    def _send(self, method, url, **kwargs):
        host = urlparse(url).netloc
        wait = self.MIN_GAP.get(host, 0) - (time.monotonic() - self.last.get(host, -1e9))
        if wait > 0:
            time.sleep(wait)
        import requests

        for attempt in range(1, TRIES + 1):
            last = attempt == TRIES
            try:
                response = self.session.request(method, url, timeout=60, **kwargs)
            except (requests.ConnectionError, requests.Timeout, requests.exceptions.ChunkedEncodingError):
                if last:
                    raise
                time.sleep(2 * attempt)  # a dropped connection: try again shortly
                continue
            self.last[host] = time.monotonic()
            if last or response.status_code not in BUSY:
                break
            time.sleep((15 if response.status_code == 429 else 2) * attempt)  # 429: asked to slow down
        response.raise_for_status()
        return response

    def get_json(self, url, params=None, headers=None):
        response = self._send("GET", url, params=params, headers=headers)
        if response.status_code == 204:
            return None  # "No Content": the service answered and has nothing
        try:
            return response.json()
        except ValueError:
            raise BadReply("the reply was not JSON")

    def get_text(self, url, params=None, headers=None):
        return self._send("GET", url, params=params, headers=headers).text

    def get_bytes(self, url, params=None, headers=None):
        return self._send("GET", url, params=params, headers=headers).content

    def post_form(self, url, data, headers=None):
        return self._send("POST", url, data=data, headers=headers).json()
