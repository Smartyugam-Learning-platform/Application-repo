"""Quiz attempt persistence and user-scope tests without database connections."""

import asyncio
from datetime import datetime, timezone
from uuid import uuid4

from app.db.repositories.learning import get_quiz_attempts
from app.models.quiz_attempt import QuizAttempt
from app.schemas.learning import QuizAttemptCreate
from app.services import learning_service


class FakeScalars:
    def __init__(self, values: list[object]) -> None:
        self.values = values

    def all(self) -> list[object]:
        return self.values


class FakeResult:
    def __init__(self, values: list[object]) -> None:
        self.values = values

    def scalars(self) -> FakeScalars:
        return FakeScalars(self.values)


class QuizSession:
    def __init__(self) -> None:
        self.records: list[QuizAttempt] = []
        self.statement = None

    def add(self, record: QuizAttempt) -> None:
        record.id = record.id or uuid4()
        record.created_at = record.created_at or datetime.now(timezone.utc)
        self.records.append(record)

    async def commit(self) -> None:
        pass

    async def refresh(self, record: QuizAttempt) -> None:
        record.id = record.id or uuid4()
        record.created_at = record.created_at or datetime.now(timezone.utc)

    async def execute(self, statement: object) -> FakeResult:
        self.statement = statement
        return FakeResult([record for record in self.records if record.user_id == authenticated_user_id])


authenticated_user_id = uuid4()


def test_saving_quiz_attempt_stores_and_returns_values(monkeypatch) -> None:
    session = QuizSession()
    user_id, chapter_id, topic_id = uuid4(), uuid4(), uuid4()
    answers = {"q1": "b", "q2": "a"}
    monkeypatch.setattr(
        learning_service.learning_repository,
        "get_published_chapter_with_topic",
        lambda db, chapter, topic: asyncio.sleep(0, result=(object(), object())),
    )

    result = asyncio.run(
        learning_service.save_quiz_attempt(
            session,
            user_id,
            QuizAttemptCreate(
                chapter_id=chapter_id,
                topic_id=topic_id,
                score=8,
                total=10,
                answers=answers,
            ),
        )
    )

    stored = session.records[0]
    assert result.id == stored.id
    assert result.score == stored.score == 8
    assert result.total == stored.total == 10
    assert result.answers == stored.answers == answers
    assert stored.user_id == user_id


def test_quiz_attempt_history_is_scoped_to_current_user() -> None:
    global authenticated_user_id
    authenticated_user_id = uuid4()
    other_user_id = uuid4()
    own = QuizAttempt(
        id=uuid4(), user_id=authenticated_user_id, chapter_id=uuid4(),
        score=4, total=5, answers={"q1": "a"}, created_at=datetime.now(timezone.utc),
    )
    other = QuizAttempt(
        id=uuid4(), user_id=other_user_id, chapter_id=uuid4(),
        score=1, total=5, answers={"q1": "c"}, created_at=datetime.now(timezone.utc),
    )
    session = QuizSession()
    session.records = [own, other]

    result = asyncio.run(get_quiz_attempts(session, authenticated_user_id))

    assert result == [own]
    statement = session.statement.compile()
    assert "quiz_attempts.user_id" in str(statement)
    assert authenticated_user_id in statement.params.values()
    assert all(attempt.user_id == authenticated_user_id for attempt in result)
    assert other not in result
