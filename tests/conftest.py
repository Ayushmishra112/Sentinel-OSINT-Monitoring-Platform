import os
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))


def make_store():
    """SQLite in memory, or the database in TEST_DATABASE_URL (emptied first) to check Postgres."""
    from sentinel.store import Store, metadata

    url = os.environ.get("TEST_DATABASE_URL", "sqlite://")
    made = Store(url)
    if url != "sqlite://":
        metadata.drop_all(made.engine)
        metadata.create_all(made.engine)
    return made


@pytest.fixture
def store():
    return make_store()


@pytest.fixture
def settings():
    from sentinel.settings import Settings

    return Settings.from_env({})


class FakeHttp:
    """Stands in for the network. Replies are matched by a part of the URL."""

    def __init__(self, replies=None):
        self.replies = dict(replies or {})
        self.calls = []

    def _reply(self, method, url, **kwargs):
        self.calls.append((method, url, kwargs))
        for part, reply in self.replies.items():
            if part in url:
                reply = reply(url, **kwargs) if callable(reply) else reply
                if isinstance(reply, Exception):
                    raise reply
                return reply
        raise AssertionError(f"unexpected request: {url}")

    def get_json(self, url, params=None, headers=None):
        return self._reply("GET", url, params=params, headers=headers)

    def get_text(self, url, params=None, headers=None):
        return self._reply("GET", url, params=params, headers=headers)

    def get_bytes(self, url, params=None, headers=None):
        return self._reply("GET", url, params=params, headers=headers)

    def post_form(self, url, data, headers=None):
        return self._reply("POST", url, data=data, headers=headers)


@pytest.fixture
def fake_http():
    return FakeHttp
