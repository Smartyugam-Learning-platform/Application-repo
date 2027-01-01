"""Student and admin journeys for Class 9 on a real PostgreSQL database.

Set TEST_DATABASE_URL to a migrated throwaway database to run these tests.
"""

import asyncio
import os
from collections.abc import Awaitable, Callable
from datetime import datetime, timedelta, timezone
from time import time
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.db.base import Base
from app.dependencies import get_db, get_firebase_claims
from app.integrations import firebase
from app.main import app
from app.models.scholar_completion import ScholarCompletion
from app.models.scholar_exam_session import ScholarExamSession
from app.models.scholar_state import ScholarState
from app.models.user import User
from app.services import class09_content as content

URL = os.environ.get("TEST_DATABASE_URL")
pytestmark = pytest.mark.skipif(not URL, reason="TEST_DATABASE_URL is not set")
API = "/learning/scholar"


def journey(test: Callable[..., Awaitable[None]]) -> None:
    """Run a test with two students, an admin, and a session maker."""

    async def run() -> None:
        engine = create_async_engine(URL)
        sessions = async_sessionmaker(engine, expire_on_commit=False)
        who: dict[str, object] = {}

        async def database():
            async with sessions() as session:
                yield session

        app.dependency_overrides[get_db] = database
        app.dependency_overrides[get_firebase_claims] = lambda: dict(who)
        tag = uuid4().hex[:10]
        async with sessions() as db:
            for name, role in (("asha", "student"), ("bala", "student"), ("admin", "admin")):
                db.add(User(firebase_uid=f"{name}-{tag}", email=f"{name}-{tag}@example.test", role=role))
            await db.commit()
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:

            async def call(name: str, method: str, path: str, expect: int = 200, *, signed_in: float = 0, **kwargs):
                who.update(uid=f"{name}-{tag}", auth_time=signed_in)
                route = path if path.startswith(("/learning", "/admin", "/auth")) else API + path
                response = await client.request(method, route, **kwargs)
                assert response.status_code == expect, (method, path, response.status_code, response.text[:400])
                return response.json() if response.content else None

            for name in ("asha", "bala"):
                await call(
                    name,
                    "PATCH",
                    "/learning/profile",
                    json={"grade_code": "class-09", "board": "Tamil Nadu State Board", "nickname": name.title()},
                )
            try:
                await test(call, sessions, tag)
            finally:
                app.dependency_overrides.clear()
                await engine.dispose()

    asyncio.run(run())


def test_student_learns_plans_and_writes_notes() -> None:
    async def run(call, sessions, tag) -> None:
        catalog = await call("asha", "GET", "/catalog")
        assert [len(subject["chapters"]) for subject in catalog["subjects"]] == [7, 7, 9, 25, 30]
        lesson = await call("asha", "GET", "/chapters/science-02")
        assert lesson["pages"] and lesson["chapter"]["topics"]
        await call("asha", "GET", "/chapters/nope", 404)
        await call("asha", "PUT", "/state", 204, json={"chapter_key": "science-02", "page": 15})
        await call("asha", "PUT", "/chapters/science-02/completion", json={"completed": True})
        await call("asha", "PUT", "/chapters/science-02/completion", json={"completed": True})
        state = await call("asha", "GET", "/state")
        assert state["completed_chapters"] == 1 and state["streak_days"] == 1
        assert (await call("bala", "GET", "/state"))["completed_chapters"] == 0

        await call("asha", "PUT", "/notes/science-02", json={"content": "v = u + at"})
        assert (await call("asha", "GET", "/notes/science-02"))["content"] == "v = u + at"
        assert (await call("bala", "GET", "/notes/science-02"))["content"] == ""
        assert await call("bala", "GET", "/notes") == []

        task = await call(
            "asha", "POST", "/tasks", 201, json={"title": "Revise", "due_date": datetime.now().date().isoformat()}
        )
        assert (await call("asha", "PATCH", f"/tasks/{task['id']}", json={"done": True}))["done"] is True
        await call("bala", "PATCH", f"/tasks/{task['id']}", 404, json={"done": False})
        await call("bala", "DELETE", f"/tasks/{task['id']}", 404)
        await call("asha", "DELETE", f"/tasks/{task['id']}", 204)
        assert await call("asha", "GET", "/tasks") == []

        reply = await call(
            "asha", "POST", "/tutor", json={"question": "What is centripetal force?", "chapter_key": "science-02"}
        )
        assert reply["answer"] and reply["citations"] and reply["remaining"] == 99
        reply = await call("asha", "POST", "/tutor", json={"question": "What is an irrational number?"})
        assert reply["citations"][0]["chapter_key"] == "maths-02" and reply["remaining"] == 98
        help_reply = await call("asha", "POST", "/tutor", json={"question": "I want to die"})
        assert "1098" in help_reply["answer"] and help_reply["remaining"] == 98
        await call("asha", "POST", "/tutor", 404, json={"question": "What is force?", "chapter_key": "none-01"})

    journey(run)


def test_mock_test_hides_answers_and_grades_on_the_server() -> None:
    async def run(call, sessions, tag) -> None:
        body = {"mode": "mock", "subject_key": "science", "chapter_keys": ["science-20"], "question_count": 5}
        exam = await call("asha", "POST", "/exams", 201, json=body)
        path = f"/exams/{exam['id']}"
        assert exam["results"] is None and exam["deadline"]
        assert all("answer" not in item and "explanation" not in item for item in exam["questions"])
        await call("asha", "POST", "/exams", 409, json=body)
        await call("bala", "GET", path, 404)
        await call("bala", "POST", f"{path}/submit", 404, json={"answers": {}, "flagged": []})
        await call("asha", "POST", f"{path}/check", 409, json={"index": 0, "answer": 1})
        key = [content.find_question(item["id"])["answer"]["index"] for item in exam["questions"]]
        answers = {"0": key[0], "1": key[1], "2": (key[2] + 1) % 4}
        await call("asha", "PUT", f"{path}/answers", json={"answers": answers, "flagged": [2]})
        resumed = await call("asha", "GET", "/exams/active")
        assert resumed["answers"] == answers and resumed["flagged"] == [2] and resumed["results"] is None
        done = await call("asha", "POST", f"{path}/submit", json={"answers": answers, "flagged": []})
        assert (done["score"], done["total"], done["status"]) == (2, 5, "submitted")
        assert [item["correct"] for item in done["results"]] == [True, True, False, False, False]
        again = await call("asha", "POST", f"{path}/submit", json={"answers": {"2": key[2]}, "flagged": []})
        assert again["score"] == 2
        await call("asha", "PUT", f"{path}/answers", 409, json={"answers": {}, "flagged": []})
        assert await call("asha", "GET", "/exams/active") is None
        analytics = await call("asha", "GET", "/analytics")
        assert analytics["average_percent"] == 40 and analytics["weak_topics"][0]["chapter_key"] == "science-20"

    journey(run)


def test_expired_test_keeps_saved_answers_only() -> None:
    async def run(call, sessions, tag) -> None:
        exam = await call(
            "asha", "POST", "/exams", 201, json={"mode": "mock", "subject_key": "science", "question_count": 5}
        )
        path = f"/exams/{exam['id']}"
        key = [content.find_question(item["id"])["answer"]["index"] for item in exam["questions"]]
        await call("asha", "PUT", f"{path}/answers", json={"answers": {"0": key[0]}, "flagged": []})
        async with sessions() as db:
            await db.execute(
                update(ScholarExamSession)
                .where(ScholarExamSession.id == exam["id"])
                .values(deadline=datetime.now(timezone.utc) - timedelta(minutes=2))
            )
            await db.commit()
        late = {"answers": {str(index): value for index, value in enumerate(key)}, "flagged": []}
        done = await call("asha", "POST", f"{path}/submit", json=late)
        assert (done["status"], done["score"]) == ("timed_out", 1)

    journey(run)


def test_practice_shows_the_answer_after_each_question() -> None:
    async def run(call, sessions, tag) -> None:
        exam = await call(
            "asha", "POST", "/exams", 201, json={"mode": "practice", "subject_key": "maths", "question_count": 5}
        )
        assert exam["deadline"] is None
        key = content.find_question(exam["questions"][0]["id"])["answer"]["index"]
        good = await call("asha", "POST", f"/exams/{exam['id']}/check", json={"index": 0, "answer": key})
        bad = await call("asha", "POST", f"/exams/{exam['id']}/check", json={"index": 1, "answer": 99})
        assert good["correct"] is True and bad["correct"] is False
        await call(
            "asha", "POST", "/exams", 422, json={"mode": "practice", "subject_key": "tamil", "question_count": 5}
        )

    journey(run)


def test_admin_console_and_audit_log() -> None:
    async def run(call, sessions, tag) -> None:
        admin = "/admin"
        for path in ("/overview", "/students", "/content", "/content/science-02", "/audit-logs"):
            await call("asha", "GET", admin + path, 403)
        await call("asha", "PATCH", f"{admin}/content", 403, json={"keys": ["science-02"], "published": False})
        await call("asha", "PUT", "/chapters/science-02/completion", json={"completed": True})
        overview = await call("admin", "GET", f"{admin}/overview?days=7")
        assert overview["total_students"] >= 2 and overview["lessons_completed"] >= 1 and len(overview["series"]) == 7
        found = await call("admin", "GET", f"{admin}/students?q=asha-{tag}&active_within_days=1&grade=class-09")
        assert found["total"] == 1 and found["items"][0]["lessons_completed"] == 1
        student = await call("admin", "GET", f"{admin}/students/{found['items'][0]['id']}")
        assert student["completed"][0]["title"] and "notes" not in student

        review = await call("admin", "GET", f"{admin}/content/science-02")
        assert review["pages"][0]["raw"] and review["questions"][0]["answer"]
        try:
            body = {"keys": ["science-02"], "published": False, "reviewed": True}
            assert (await call("admin", "PATCH", f"{admin}/content", json=body))["changed"]
            await call("asha", "GET", "/chapters/science-02", 404)
            hidden = await call("asha", "GET", "/catalog")
            assert "science-02" not in [item["key"] for sub in hidden["subjects"] for item in sub["chapters"]]
            await call("admin", "PATCH", f"{admin}/content", 404, json={"keys": ["nope"], "published": False})
        finally:
            body = {"keys": ["science-02"], "published": True, "reviewed": False}
            await call("admin", "PATCH", f"{admin}/content", json=body)
        await call("asha", "GET", "/chapters/science-02")
        logs = await call("admin", "GET", f"{admin}/audit-logs?limit=10")
        assert {"chapter.unpublish", "chapter.publish"} <= {item["action"] for item in logs["items"]}
        async with sessions() as db:
            user = await db.scalar(select(User).where(User.firebase_uid == f"asha-{tag}"))
            assert user.last_active_at is not None

    journey(run)


def test_every_question_has_one_valid_answer() -> None:
    for key in content.chapters_by_key():
        for item in content.load_questions(key):
            assert item["prompt"] and len(set(item["options"])) == len(item["options"]) >= 3, item["id"]
            assert 0 <= item["answer"]["index"] < len(item["options"]), item["id"]


def test_two_first_sign_ins_at_once_make_one_account() -> None:
    from app.services.auth_service import sync_user

    async def run(call, sessions, tag) -> None:
        claims = {"uid": f"new-{tag}", "email": f"new-{tag}@example.test", "auth_time": 1_750_000_000}

        async def sign_in():
            async with sessions() as db:
                return (await sync_user(db, claims)).id

        assert len(set(await asyncio.gather(*(sign_in() for _ in range(4))))) == 1

    journey(run)


def test_class_9_has_only_the_state_board() -> None:
    async def run(call, sessions, tag) -> None:
        assert (await call("asha", "GET", "/catalog"))["board"] == "Tamil Nadu State Board"
        refused = await call(
            "new", "PATCH", "/learning/profile", 401, json={"grade_code": "class-09", "board": "CBSE"}
        )
        assert refused["error"]["code"] == "unauthorized"
        async with sessions() as db:
            db.add(User(firebase_uid=f"new-{tag}", email=f"new-{tag}@example.test", role="student"))
            await db.commit()
        refused = await call(
            "new", "PATCH", "/learning/profile", 422, json={"grade_code": "class-09", "board": "CBSE"}
        )
        assert refused["error"]["code"] == "board_unavailable"
        saved = await call("new", "PATCH", "/learning/profile", json={"grade_code": "class-09", "nickname": "Nila"})
        assert (saved["board"], saved["nickname"]) == ("Tamil Nadu State Board", "Nila")

    journey(run)


def test_deleting_an_account_removes_everything_saved(monkeypatch: pytest.MonkeyPatch) -> None:
    gone: list[str] = []

    async def kept(sessions, uid: str) -> dict[str, int]:
        """Count the rows that belong to a student in every table."""
        async with sessions() as db:
            user_id = await db.scalar(select(User.id).where(User.firebase_uid == uid))
            counts = {"users": int(user_id is not None)}
            for table in Base.metadata.sorted_tables:
                for column in table.columns:
                    if any(key.column.table.name == "users" for key in column.foreign_keys):
                        rows = select(func.count()).select_from(table).where(column == (user_id or saved_id[uid]))
                        counts[table.name] = counts.get(table.name, 0) + int(await db.scalar(rows) or 0)
            saved_id.setdefault(uid, user_id)
        return {name: count for name, count in counts.items() if count}

    saved_id: dict[str, object] = {}

    async def run(call, sessions, tag) -> None:
        for name in ("asha", "bala"):
            await call(name, "PUT", "/state", 204, json={"chapter_key": "science-02", "page": 17})
            await call(name, "PUT", "/labs/motion", 204, json={"done": [0]})
            await call(name, "PUT", "/chapters/science-02/completion", json={"completed": True})
            await call(name, "PUT", "/notes/science-02", json={"content": "v = u + at"})
            await call(name, "POST", "/tasks", 201, json={"title": "Revise", "due_date": "2027-01-02"})
            await call(name, "POST", "/tutor", json={"question": "What is centripetal force?"})
            await call(
                name,
                "POST",
                "/exams",
                201,
                json={"mode": "practice", "subject_key": "science", "chapter_keys": ["science-20"], "question_count": 5},
            )
        before = await kept(sessions, f"asha-{tag}")
        assert {"users", "student_profiles", "scholar_states", "scholar_completions", "scholar_notes"} <= set(before)
        assert {"scholar_tasks", "ai_usage_logs", "scholar_exam_sessions"} <= set(before)

        # The student must have just signed in, and an admin account cannot be deleted this way.
        assert (await call("asha", "DELETE", "/auth/me", 403))["error"]["code"] == "recent_sign_in_needed"
        old = time() - 400
        assert (await call("asha", "DELETE", "/auth/me", 403, signed_in=old))["error"]["code"] == "recent_sign_in_needed"
        assert (await call("admin", "DELETE", "/auth/me", 403, signed_in=time()))["error"]["code"] == "forbidden"

        def broken(uid: str) -> None:
            raise RuntimeError("Firebase is down")

        monkeypatch.setattr(firebase, "delete_account", broken)
        assert (await call("asha", "DELETE", "/auth/me", 503, signed_in=time()))["error"]["code"] == "delete_failed"
        assert await kept(sessions, f"asha-{tag}") == before

        monkeypatch.setattr(firebase, "delete_account", gone.append)
        await call("asha", "DELETE", "/auth/me", 204, signed_in=time())
        assert gone == [f"asha-{tag}"]
        assert await kept(sessions, f"asha-{tag}") == {}
        assert await kept(sessions, f"bala-{tag}") == before
        await call("asha", "GET", "/state", 401)

        # The old token still works for a while, but it must not bring the account back.
        monkeypatch.setattr(firebase, "account_exists", lambda uid: uid not in gone)
        await call("asha", "POST", "/auth/sync", 401, signed_in=time())
        assert await kept(sessions, f"asha-{tag}") == {}

    journey(run)


def test_every_kind_of_progress_is_kept_in_the_database() -> None:
    """Save from one session, then read the rows back with a new one."""

    async def run(call, sessions, tag) -> None:
        # The first saves of a new student can arrive together.
        await asyncio.gather(
            call("asha", "PUT", "/state", 204, json={"chapter_key": "science-02", "page": 17}),
            call("asha", "PUT", "/labs/motion", 204, json={"done": [0]}),
            call("asha", "PUT", "/labs/dice", 204, json={"done": [2]}),
        )
        for page in (18, 18, 14, 17):
            await call("asha", "PUT", "/state", 204, json={"chapter_key": "science-02", "page": page})
        await call("asha", "PUT", "/labs/motion", 204, json={"done": [2, 1]})
        await call("asha", "PUT", "/labs/motion", 204, json={"done": [0]})
        await call("asha", "PUT", "/labs/rocket", 404, json={"done": [0]})
        await call("asha", "PUT", "/labs/science-99", 404, json={"done": [0]})
        await call("asha", "PUT", "/labs/tamil-01", 204, json={"done": [1]})
        await call("asha", "PUT", "/labs/motion", 404, json={"done": [3]})
        await call("asha", "PUT", "/chapters/science-02/completion", json={"completed": True})
        await call("asha", "PUT", "/chapters/maths-01/completion", json={"completed": True})
        await call("asha", "PATCH", "/learning/profile", json={"nickname": "Asha K"})
        async with sessions() as db:
            user = (await db.execute(select(User).where(User.firebase_uid == f"asha-{tag}"))).scalar_one()
            state = await db.get_one(ScholarState, user.id)
            assert (state.last_chapter_key, state.reading, state.streak_days) == ("maths-01", {"science-02": 17}, 1)
            assert state.seen == {"science-02": [14, 17, 18]}
            assert state.labs == {"motion": [0, 1, 2], "dice": [2], "tamil-01": [1]}
            rows = await db.execute(select(ScholarCompletion.chapter_key).where(ScholarCompletion.user_id == user.id))
            assert set(rows.scalars()) == {"science-02", "maths-01"}
        seen = await call("asha", "GET", "/state")
        assert seen["pages_read"] == {"science-02": 3}
        assert seen["labs"] == {"motion": [0, 1, 2], "dice": [2], "tamil-01": [1]} and seen["completed_chapters"] == 2
        assert (await call("asha", "GET", "/learning/profile"))["nickname"] == "Asha K"
        other = await call("bala", "GET", "/state")
        assert other["labs"] == {} and other["reading"] == {} and other["completed_chapters"] == 0

    journey(run)
