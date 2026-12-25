"""Learning progress tests for idempotent completion and per-user listing."""

import asyncio
from datetime import datetime, timezone
from uuid import uuid4

from app.db.repositories.learning import get_user_progress
from app.models.lesson_completion import LessonCompletion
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


class ProgressSession:
    def __init__(self) -> None:
        self.records: list[LessonCompletion] = []
        self.commits = 0
        self.statement = None

    def add(self, record: LessonCompletion) -> None:
        if record.id is None:
            record.id = uuid4()
        if record.completed_at is None:
            record.completed_at = datetime.now(timezone.utc)
        self.records.append(record)

    async def commit(self) -> None:
        self.commits += 1

    async def refresh(self, record: LessonCompletion) -> None:
        if record.id is None:
            record.id = uuid4()
        if record.completed_at is None:
            record.completed_at = datetime.now(timezone.utc)

    async def execute(self, statement: object) -> FakeResult:
        self.statement = statement
        return FakeResult([record for record in self.records if record.user_id == current_user_id])


current_user_id = uuid4()


def test_completing_same_lesson_twice_is_idempotent(monkeypatch) -> None:
    session = ProgressSession()
    user_id, chapter_id, topic_id = uuid4(), uuid4(), uuid4()
    monkeypatch.setattr(
        learning_service.learning_repository,
        "get_published_chapter_with_topic",
        lambda db, chapter, topic: asyncio.sleep(0, result=(object(), object())),
    )

    async def find_existing(db, uid, chapter, topic):
        return next(
            (
                record
                for record in db.records
                if (record.user_id, record.chapter_id, record.topic_id) == (uid, chapter, topic)
            ),
            None,
        )

    monkeypatch.setattr(learning_service.learning_repository, "find_user_progress", find_existing)

    first = asyncio.run(learning_service.update_progress(session, user_id, chapter_id, topic_id, True))
    second = asyncio.run(learning_service.update_progress(session, user_id, chapter_id, topic_id, True))

    assert first.id == second.id
    assert len(session.records) == 1
    assert session.records[0].user_id == user_id
    assert session.commits == 2


def test_progress_list_is_filtered_by_current_user() -> None:
    global current_user_id
    current_user_id = uuid4()
    other_user_id = uuid4()
    chapter_id = uuid4()
    own_record = LessonCompletion(
        id=uuid4(), user_id=current_user_id, chapter_id=chapter_id, completed_at=datetime.now(timezone.utc)
    )
    another_users_record = LessonCompletion(
        id=uuid4(), user_id=other_user_id, chapter_id=uuid4(), completed_at=datetime.now(timezone.utc)
    )
    session = ProgressSession()
    session.records = [own_record, another_users_record]

    result = asyncio.run(get_user_progress(session, current_user_id))

    assert result == [own_record]
    compiled = session.statement.compile()
    assert "lesson_completions.user_id" in str(compiled)
    assert current_user_id in compiled.params.values()
    assert all(record.user_id == current_user_id for record in result)
    assert another_users_record not in result
