"""HTTP integration tests for /learning/* routes via FastAPI TestClient."""

from datetime import datetime, timezone
from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.dependencies import get_current_user, get_db
from app.main import app
from app.models.lesson_completion import LessonCompletion
from app.models.quiz_attempt import QuizAttempt
from app.models.student_profile import StudentProfile
from app.models.student_reward import StudentReward
from app.schemas.learning import (
    ClassCatalogOut,
    ProgressOut,
    QuizAttemptOut,
    RewardOut,
)
from app.services import learning_service


class StubSession:
    def __init__(self) -> None:
        self.profile: StudentProfile | None = None
        self.added: list[object] = []

    def add(self, obj: object) -> None:
        self.added.append(obj)
        if isinstance(obj, StudentProfile):
            self.profile = obj
        elif isinstance(obj, QuizAttempt):
            obj.id = obj.id or uuid4()
            obj.created_at = obj.created_at or datetime.now(timezone.utc)

    async def commit(self) -> None:
        return None

    async def refresh(self, obj: object) -> None:
        if isinstance(obj, StudentProfile) and obj.updated_at is None:
            obj.updated_at = datetime.now(timezone.utc)
        if isinstance(obj, QuizAttempt):
            obj.id = obj.id or uuid4()
            obj.created_at = obj.created_at or datetime.now(timezone.utc)


@pytest.fixture()
def client_and_state():
    user = SimpleNamespace(
        id=uuid4(),
        firebase_uid="test-uid",
        email="student@example.com",
        role="student",
        created_at=datetime.now(timezone.utc),
    )
    session = StubSession()

    async def override_user():
        return user

    async def override_db():
        yield session

    app.dependency_overrides[get_current_user] = override_user
    app.dependency_overrides[get_db] = override_db
    try:
        with TestClient(app) as client:
            yield client, user, session
    finally:
        app.dependency_overrides.clear()


def test_learning_profile_get_patch_and_lock_via_http(
    client_and_state, monkeypatch: pytest.MonkeyPatch
) -> None:
    client, user, session = client_and_state

    async def fake_get_student_profile(db, uid):
        return db.profile if uid == user.id else None

    monkeypatch.setattr(
        learning_service.learning_repository,
        "get_student_profile",
        fake_get_student_profile,
    )

    missing = client.get("/learning/profile")
    assert missing.status_code == 200
    assert missing.json() is None

    created = client.patch(
        "/learning/profile",
        json={
            "grade_code": "class-01",
            "board": "CBSE",
            "language": "Illustrated stories",
        },
    )
    assert created.status_code == 200
    assert created.json()["grade_code"] == "class-01"
    assert created.json()["board"] == "CBSE"

    fetched = client.get("/learning/profile")
    assert fetched.status_code == 200
    assert fetched.json()["grade_code"] == "class-01"

    locked = client.patch(
        "/learning/profile",
        json={"grade_code": "class-02", "board": "CBSE"},
    )
    assert locked.status_code == 409
    assert locked.json()["error"]["code"] == "profile_track_locked"


def test_learning_catalog_quiz_progress_and_rewards_http(
    client_and_state, monkeypatch: pytest.MonkeyPatch
) -> None:
    client, user, _ = client_and_state
    chapter_id = uuid4()

    async def fake_catalog(db, class_code):
        return ClassCatalogOut(class_code=class_code, syllabi=[], document_pages=[])

    async def fake_published_chapter(db, cid, tid):
        return (object(), object()) if cid == chapter_id else None

    async def fake_list_progress(db, uid):
        return [
            LessonCompletion(
                id=uuid4(),
                user_id=uid,
                chapter_id=chapter_id,
                topic_id=None,
                completed_at=datetime.now(timezone.utc),
            )
        ]

    async def fake_list_attempts(db, uid):
        return [
            QuizAttempt(
                id=uuid4(),
                user_id=uid,
                chapter_id=chapter_id,
                topic_id=None,
                score=3,
                total=3,
                answers={"topic_index": 0, "selected": [1, 0, 1], "seconds": 12},
                created_at=datetime.now(timezone.utc),
            )
        ]

    async def fake_rewards(db, uid):
        return [
            RewardOut.model_validate(
                StudentReward(
                    id=uuid4(),
                    user_id=uid,
                    reward_key="first_lesson",
                    unlocked_at=datetime.now(timezone.utc),
                )
            )
        ]

    monkeypatch.setattr(learning_service, "get_class_catalog", fake_catalog)
    monkeypatch.setattr(
        learning_service.learning_repository,
        "get_published_chapter_with_topic",
        fake_published_chapter,
    )
    monkeypatch.setattr(
        learning_service.learning_repository, "get_user_progress", fake_list_progress
    )
    monkeypatch.setattr(
        learning_service.learning_repository, "get_quiz_attempts", fake_list_attempts
    )
    monkeypatch.setattr(learning_service, "get_rewards", fake_rewards)

    for code in ("lkg", "ukg", "class-01", "class-02", "class-03", "class-04", "class-05"):
        res = client.get(f"/learning/catalog/{code}")
        assert res.status_code == 200
        assert res.json()["class_code"] == code

    quiz_res = client.post(
        "/learning/quiz-attempts",
        json={
            "chapter_id": str(chapter_id),
            "topic_id": None,
            "score": 2,
            "total": 3,
            "answers": {"topic_index": 0, "selected": [1, 0, 0], "seconds": 18},
        },
    )
    assert quiz_res.status_code == 201
    assert quiz_res.json()["score"] == 2
    assert quiz_res.json()["total"] == 3

    invalid_quiz = client.post(
        "/learning/quiz-attempts",
        json={
            "chapter_id": str(chapter_id),
            "score": 5,
            "total": 3,
            "answers": {},
        },
    )
    assert invalid_quiz.status_code == 422

    progress_res = client.get("/learning/progress")
    assert progress_res.status_code == 200
    assert ProgressOut.model_validate(progress_res.json()[0]).chapter_id == chapter_id

    attempts_res = client.get("/learning/quiz-attempts")
    assert attempts_res.status_code == 200
    assert QuizAttemptOut.model_validate(attempts_res.json()[0]).score == 3

    rewards_res = client.get("/learning/rewards")
    assert rewards_res.status_code == 200
    assert rewards_res.json()[0]["reward_key"] == "first_lesson"
