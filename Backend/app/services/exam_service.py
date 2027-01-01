"""Practice and timed tests for Class 9, graded on the server.

Questions and answer keys come from the content files. A session stores question ids only.
"""

import math
import random
import re
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictError, DomainError, NotFoundError
from app.models.scholar_exam_session import ScholarExamSession
from app.models.user import User
from app.schemas.scholar import ExamAnswers, ExamCreate, ExamOut, ExamSummary
from app.services import class09_content as content
from app.services import scholar_service

OBJECTIVE_KINDS = ("mcq", "true_false", "fill")
_HIDDEN = ("answer", "explanation")
SUBMIT_GRACE = timedelta(seconds=15)


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _normalize(value: object) -> str:
    return re.sub(r"[^\w\u0b80-\u0bff]+", " ", str(value or "").lower()).strip()


def grade_answer(question: dict[str, Any], answer: Any) -> dict[str, Any]:
    """Grade one answer against its key and return marks with the key."""
    key = question["answer"]
    marks = int(question.get("marks", 1))
    kind = question["kind"]
    answered = answer is not None and answer != ""
    awarded = 0
    if answered and kind in {"mcq", "true_false"}:
        awarded = marks if str(answer) == str(key.get("index")) else 0
    elif answered and kind == "fill":
        accepted = {_normalize(item) for item in key.get("accept", [])}
        awarded = marks if _normalize(answer) in accepted else 0
    elif answered and kind == "written":
        text = f" {_normalize(answer)} "
        groups = key.get("keywords", [])
        found = sum(any(f" {_normalize(word)}" in text for word in group) for group in groups)
        awarded = round(marks * found / len(groups)) if groups else 0
    return {
        "answered": answered,
        "correct": marks > 0 and awarded == marks,
        "awarded": awarded,
        "marks": marks,
        "answer": key,
        "explanation": question.get("explanation"),
        "page": question.get("page"),
    }


def _questions(session: ScholarExamSession) -> list[dict[str, Any]]:
    """Load a session's questions. A question removed from the files scores nothing."""
    removed = {"kind": "written", "prompt": "This question was removed.", "options": [], "answer": {}, "marks": 0}
    return [content.find_question(item) or {**removed, "id": item} for item in session.question_ids]


def _summary(session: ScholarExamSession) -> dict[str, Any]:
    return {
        "id": session.id,
        "kind": session.kind,
        "title": session.title,
        "subject_name": session.subject_name,
        "status": session.status,
        "score": session.score,
        "total": session.total,
        "question_count": len(session.question_ids),
        "started_at": session.started_at,
        "deadline": session.deadline,
        "submitted_at": session.submitted_at,
    }


def _out(session: ScholarExamSession) -> ExamOut:
    """Serialize a session. The answer key leaves the server only after submission."""
    return ExamOut(
        **_summary(session),
        server_time=_now(),
        questions=[
            {name: value for name, value in question.items() if name not in _HIDDEN}
            for question in _questions(session)
        ],
        answers=session.answers or {},
        flagged=session.flagged or [],
        results=(
            [
                {
                    **outcome,
                    "answer": question["answer"],
                    "explanation": question.get("explanation"),
                    "page": question.get("page"),
                }
                for outcome, question in zip(session.results or [], _questions(session))
            ]
            if session.status != "active"
            else None
        ),
    )


def _finish(session: ScholarExamSession, *, timed_out: bool) -> None:
    results = [
        grade_answer(question, (session.answers or {}).get(str(index)))
        for index, question in enumerate(_questions(session))
    ]
    session.results = [
        {name: item[name] for name in ("answered", "correct", "awarded", "marks")} for item in results
    ]
    session.score = sum(item["awarded"] for item in results)
    session.status = "timed_out" if timed_out else "submitted"
    session.submitted_at = session.deadline if timed_out and session.deadline else _now()


def _expired(session: ScholarExamSession, grace: timedelta = timedelta()) -> bool:
    return bool(session.deadline and _now() > session.deadline + grace)


async def _close_if_expired(db: AsyncSession, session: ScholarExamSession) -> None:
    if session.status == "active" and _expired(session, SUBMIT_GRACE):
        _finish(session, timed_out=True)
        await db.commit()


async def _own(db: AsyncSession, user: User, exam_id: UUID, *, lock: bool = False) -> ScholarExamSession:
    statement = select(ScholarExamSession).where(
        ScholarExamSession.id == exam_id, ScholarExamSession.user_id == user.id
    )
    session = await db.scalar(statement.with_for_update() if lock else statement)
    if session is None:
        raise NotFoundError("Test not found.")
    return session


async def create_exam(db: AsyncSession, user: User, payload: ExamCreate) -> ExamOut:
    """Start a practice set or a timed mock test from the question bank."""
    await scholar_service.require_profile(db, user)
    visible = {pair[0].key: pair for pair in await scholar_service.visible_subjects(db)}
    if payload.subject_key not in visible:
        raise NotFoundError("Subject not found.")
    subject, available = visible[payload.subject_key]
    wanted = set(payload.chapter_keys)
    chapters = [item for item in available if not wanted or item.key in wanted]
    if wanted - {item.key for item in chapters}:
        raise NotFoundError("Chapter not found.")
    if payload.mode == "mock" and await get_active(db, user) is not None:
        raise ConflictError("You already have a test in progress. Resume or submit it first.")
    everything = [question for chapter in chapters for question in content.load_questions(chapter.key)]
    bank = [
        (order, question)
        for order, question in enumerate(everything)
        if payload.include_written or question["kind"] in OBJECTIVE_KINDS
    ]
    if not bank:
        raise DomainError(
            "There are no questions for this selection yet.", code="no_questions", status_code=422
        )
    picked = random.sample(bank, min(payload.question_count, len(bank)))
    picked.sort(key=lambda item: (item[1]["kind"] == "written", item[0]))
    questions = [question for _, question in picked]
    total = sum(item["marks"] for item in questions)
    started = _now()
    minutes = max(5, math.ceil(total * 2.5 / 5) * 5)
    only = chapters[0] if len(chapters) == 1 else None
    label = "Mock test" if payload.mode == "mock" else "Practice"
    session = ScholarExamSession(
        user_id=user.id,
        grade_code=scholar_service.CLASS_CODE,
        kind=payload.mode,
        title=f"{label}: {only.title if only else subject.name}"[:255],
        subject_name=subject.name,
        chapter_key=only.key if only else None,
        status="active",
        question_ids=[question["id"] for question in questions],
        answers={},
        flagged=[],
        total=total,
        started_at=started,
        deadline=started + timedelta(minutes=minutes) if payload.mode == "mock" else None,
    )
    db.add(session)
    await db.commit()
    return _out(session)


async def get_active(db: AsyncSession, user: User) -> ExamOut | None:
    """Return the timed test in progress, closing it first when time has run out."""
    session = await db.scalar(
        select(ScholarExamSession).where(
            ScholarExamSession.user_id == user.id,
            ScholarExamSession.status == "active",
            ScholarExamSession.deadline.is_not(None),
        )
    )
    if session is None:
        return None
    await _close_if_expired(db, session)
    return _out(session) if session.status == "active" else None


async def list_exams(db: AsyncSession, user: User) -> list[ExamSummary]:
    """List the student's tests, newest first."""
    result = await db.execute(
        select(ScholarExamSession)
        .where(ScholarExamSession.user_id == user.id)
        .order_by(ScholarExamSession.started_at.desc())
        .limit(100)
    )
    sessions = list(result.scalars().all())
    for session in sessions:
        await _close_if_expired(db, session)
    return [ExamSummary(**_summary(session)) for session in sessions]


async def get_exam(db: AsyncSession, user: User, exam_id: UUID) -> ExamOut:
    """Return one test with its key hidden until it is submitted."""
    session = await _own(db, user, exam_id)
    await _close_if_expired(db, session)
    return _out(session)


def _clean_answers(session: ScholarExamSession, answers: dict[str, Any]) -> dict[str, Any]:
    clean: dict[str, Any] = {}
    for key, value in answers.items():
        if not str(key).isdigit() or int(key) >= len(session.question_ids) or value in (None, ""):
            continue
        clean[str(int(key))] = value if isinstance(value, int) else str(value)[:4000]
    return clean


async def save_answers(db: AsyncSession, user: User, exam_id: UUID, payload: ExamAnswers) -> ExamOut:
    """Save answers while the test is open. Late saves close the test instead."""
    session = await _own(db, user, exam_id, lock=True)
    if session.status == "active" and _expired(session, SUBMIT_GRACE):
        _finish(session, timed_out=True)
    elif session.status != "active":
        raise ConflictError("This test has already been submitted.")
    else:
        session.answers = _clean_answers(session, payload.answers)
        session.flagged = sorted({item for item in payload.flagged if 0 <= item < len(session.question_ids)})
    await db.commit()
    return _out(session)


async def check_answer(
    db: AsyncSession, user: User, exam_id: UUID, index: int, answer: Any
) -> dict[str, Any]:
    """Grade one question straight away. Only practice sets allow this."""
    session = await _own(db, user, exam_id, lock=True)
    if session.kind != "practice" or session.status != "active":
        raise ConflictError("Answers are shown after the test is submitted.")
    if index >= len(session.question_ids):
        raise NotFoundError("Question not found.")
    session.answers = {**(session.answers or {}), **_clean_answers(session, {str(index): answer})}
    await db.commit()
    return grade_answer(_questions(session)[index], answer)


async def submit_exam(db: AsyncSession, user: User, exam_id: UUID, payload: ExamAnswers | None) -> ExamOut:
    """Grade and close a test. Submitting twice returns the first result."""
    session = await _own(db, user, exam_id, lock=True)
    if session.status == "active":
        late = _expired(session, SUBMIT_GRACE)
        if payload is not None and payload.answers and not late:
            session.answers = _clean_answers(session, payload.answers)
        _finish(session, timed_out=late)
        await scholar_service.record_study(db, user.id)
    await db.commit()
    return _out(session)


async def get_analytics(db: AsyncSession, user: User) -> dict[str, Any]:
    """Summarize progress, scores by subject, and chapters that need revision."""
    catalog = await scholar_service.get_catalog(db, user)
    state = await scholar_service.get_state(db, user)
    result = await db.execute(
        select(ScholarExamSession)
        .where(ScholarExamSession.user_id == user.id, ScholarExamSession.status != "active")
        .order_by(ScholarExamSession.submitted_at.desc())
        .limit(100)
    )
    sessions = list(result.scalars().all())
    chapters: dict[str, dict[str, Any]] = {}
    by_subject: dict[str, list[int]] = {}
    for session in sessions:
        pair = by_subject.setdefault(session.subject_name or "", [0, 0])
        pair[0] += session.score or 0
        pair[1] += session.total
        for question, outcome in zip(_questions(session), session.results or []):
            if "chapter_key" not in question:
                continue
            row = chapters.setdefault(
                question["chapter_key"],
                {
                    "chapter_key": question["chapter_key"],
                    "chapter_title": question["chapter_title"],
                    "subject": session.subject_name or "",
                    "correct": 0,
                    "total": 0,
                },
            )
            row["total"] += 1
            row["correct"] += bool(outcome["correct"])
    known = {chapter.key for subject in catalog.subjects for chapter in subject.chapters}
    weak = [
        row
        for row in chapters.values()
        if row["chapter_key"] in known and row["total"] >= 2 and row["correct"] / row["total"] < 0.6
    ]
    weak.sort(key=lambda row: row["correct"] / row["total"])
    scored, possible = (sum(pair[i] for pair in by_subject.values()) for i in (0, 1))
    return {
        "completed_chapters": state.completed_chapters,
        "total_chapters": state.total_chapters,
        "tests_taken": len(sessions),
        "average_percent": round(100 * scored / possible) if possible else None,
        "streak_days": state.streak_days,
        "subjects": [
            {
                "name": subject.name,
                "completed": sum(chapter.completed for chapter in subject.chapters),
                "total": len(subject.chapters),
                "average_percent": (
                    round(100 * by_subject[subject.name][0] / by_subject[subject.name][1])
                    if by_subject.get(subject.name, [0, 0])[1]
                    else None
                ),
            }
            for subject in catalog.subjects
        ],
        "weak_topics": weak[:12],
        "history": [_summary(session) for session in sessions[:20]],
    }
