"""Student learning profile fetch, creation, and locked-track enforcement tests."""

import asyncio
from datetime import datetime, timezone
from uuid import uuid4

import pytest

from app.core.exceptions import DomainError
from app.models.student_profile import StudentProfile
from app.schemas.learning import StudentProfileUpdate
from app.services import learning_service


class ProfileSession:
    def __init__(self, initial: StudentProfile | None = None) -> None:
        self.profile = initial
        self.commits = 0

    def add(self, profile: StudentProfile) -> None:
        self.profile = profile

    async def commit(self) -> None:
        self.commits += 1

    async def refresh(self, profile: StudentProfile) -> None:
        if profile.updated_at is None:
            profile.updated_at = datetime.now(timezone.utc)


def test_get_profile_returns_none_when_absent(monkeypatch: pytest.MonkeyPatch) -> None:
    session = ProfileSession(None)
    user_id = uuid4()
    monkeypatch.setattr(
        learning_service.learning_repository,
        "get_student_profile",
        lambda db, uid: asyncio.sleep(0, result=None),
    )

    assert asyncio.run(learning_service.get_profile(session, user_id)) is None


def test_update_profile_creates_and_updates_language_idempotently(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    session = ProfileSession(None)
    user_id = uuid4()
    monkeypatch.setattr(
        learning_service.learning_repository,
        "get_student_profile",
        lambda db, uid: asyncio.sleep(0, result=db.profile),
    )

    created = asyncio.run(
        learning_service.update_profile(
            session,
            user_id,
            StudentProfileUpdate(
                grade_code="lkg",
                board="CBSE",
                language="Illustrated stories",
            ),
        )
    )
    assert created.grade_code == "lkg"
    assert created.board == "CBSE"
    assert created.language == "Illustrated stories"

    updated = asyncio.run(
        learning_service.update_profile(
            session,
            user_id,
            StudentProfileUpdate(
                grade_code="lkg",
                board="CBSE",
                language="Visual experiments",
            ),
        )
    )
    assert updated.language == "Visual experiments"
    assert session.commits == 2


def test_update_profile_rejects_changing_locked_grade_or_board(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    user_id = uuid4()
    existing = StudentProfile(
        user_id=user_id,
        grade_code="class-03",
        board="CBSE",
        language="Illustrated stories",
        updated_at=datetime.now(timezone.utc),
    )
    session = ProfileSession(existing)
    monkeypatch.setattr(
        learning_service.learning_repository,
        "get_student_profile",
        lambda db, uid: asyncio.sleep(0, result=db.profile),
    )

    with pytest.raises(DomainError) as exc_info:
        asyncio.run(
            learning_service.update_profile(
                session,
                user_id,
                StudentProfileUpdate(grade_code="class-04", board="CBSE"),
            )
        )
    assert exc_info.value.status_code == 409

    with pytest.raises(DomainError) as board_exc:
        asyncio.run(
            learning_service.update_profile(
                session,
                user_id,
                StudentProfileUpdate(
                    grade_code="class-03",
                    board="Tamil Nadu State Board",
                ),
            )
        )
    assert board_exc.value.status_code == 409
