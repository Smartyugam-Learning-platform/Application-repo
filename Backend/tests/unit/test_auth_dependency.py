"""Unit tests for Firebase token verification and Neon user lookup dependencies."""

import asyncio
from types import SimpleNamespace

import pytest
from fastapi.security import HTTPAuthorizationCredentials

from app import dependencies
from app.core.exceptions import UnauthorizedError


class FakeResult:
    def __init__(self, user: object) -> None:
        self.user = user

    def scalar_one_or_none(self) -> object:
        return self.user


class FakeSession:
    def __init__(self, user: object) -> None:
        self.user = user
        self.statement = None

    async def execute(self, statement: object) -> FakeResult:
        self.statement = statement
        return FakeResult(self.user)


def test_firebase_claims_are_verified(monkeypatch: pytest.MonkeyPatch) -> None:
    claims = {"uid": "firebase-user", "role": "admin"}
    seen_tokens: list[str] = []
    monkeypatch.setattr(
        dependencies,
        "verify_id_token",
        lambda token: seen_tokens.append(token) or claims,
    )
    credentials = HTTPAuthorizationCredentials(scheme="Bearer", credentials="verified-token")

    result = asyncio.run(dependencies.get_firebase_claims(credentials))

    assert result is claims
    assert seen_tokens == ["verified-token"]


def test_current_user_uses_verified_firebase_uid_not_claimed_role() -> None:
    user = SimpleNamespace(firebase_uid="firebase-user", id="db-user", role="student")
    session = FakeSession(user)

    result = asyncio.run(
        dependencies.get_current_user({"uid": "firebase-user", "role": "admin", "user_id": "forged"}, session)
    )

    assert result is user
    parameters = session.statement.compile().params
    assert "firebase-user" in parameters.values()
    assert "forged" not in parameters.values()


def test_invalid_firebase_token_is_sanitized(monkeypatch: pytest.MonkeyPatch) -> None:
    def fail_verification(token: str) -> dict[str, object]:
        raise RuntimeError("private token validation detail")

    monkeypatch.setattr(dependencies, "verify_id_token", fail_verification)
    credentials = HTTPAuthorizationCredentials(scheme="Bearer", credentials="invalid")

    with pytest.raises(UnauthorizedError) as exc_info:
        asyncio.run(dependencies.get_firebase_claims(credentials))

    assert "private token validation detail" not in str(exc_info.value)
