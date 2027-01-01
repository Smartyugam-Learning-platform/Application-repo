"""Shared test setup. Integration tests need PostgreSQL; see tests/integration."""

import os
from collections.abc import Iterator

import pytest

# Tests must never spend the real AI quota, even when Backend/.env holds the keys.
# An empty environment variable wins over the .env file.
for name in ("GROQ_API_KEY", "RAG_API_URL", "RAG_API_KEY"):
    os.environ[name] = ""


@pytest.fixture(autouse=True)
def no_real_firebase(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    """Never look up or delete a real sign-in account from a test."""
    from app.integrations import firebase

    def refuse(uid: str) -> None:
        raise AssertionError("This test must replace firebase.delete_account")

    monkeypatch.setattr(firebase, "account_exists", lambda uid: True)
    monkeypatch.setattr(firebase, "delete_account", refuse)
    yield
