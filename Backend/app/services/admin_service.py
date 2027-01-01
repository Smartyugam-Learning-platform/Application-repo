"""Admin console: overview, students, Class 9 content status, and the audit log."""

from datetime import date, datetime, timedelta, timezone
from typing import Any
from uuid import UUID

from sqlalchemy import Date, cast, func, literal_column, or_, select, true
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError
from app.models.admin_audit_log import AdminAuditLog
from app.models.ai_usage_log import AIUsageLog
from app.models.ingestion_job import IngestionJob
from app.models.lesson_completion import LessonCompletion
from app.models.quiz_attempt import QuizAttempt
from app.models.scholar_chapter_status import ScholarChapterStatus
from app.models.scholar_completion import ScholarCompletion
from app.models.scholar_exam_session import ScholarExamSession
from app.models.student_profile import StudentProfile
from app.models.user import User
from app.services import class09_content as content
from app.services.scholar_service import india_day_start, india_today


def _percent(score: int | None, total: int | None) -> int | None:
    return round(100 * (score or 0) / total) if total else None


async def _pairs(db: AsyncSession, statement: Any) -> dict[Any, int]:
    return {key: int(value or 0) for key, value in (await db.execute(statement)).all()}


async def get_overview(db: AsyncSession, days: int) -> dict[str, Any]:
    """Return headline numbers and a daily activity series for the chosen range."""
    today = india_day_start()
    start_day = india_today() - timedelta(days=days - 1)
    since = india_day_start(start_day)
    student = User.role == "student"

    async def count(model: Any, *where: Any) -> int:
        return int(await db.scalar(select(func.count()).select_from(model).where(*where)) or 0)

    groups = (
        await db.execute(
            select(StudentProfile.grade_code, StudentProfile.board, func.count())
            .select_from(User)
            .join(StudentProfile, StudentProfile.user_id == User.id, isouter=True)
            .where(student)
            .group_by(StudentProfile.grade_code, StudentProfile.board)
            .order_by(func.count().desc())
        )
    ).all()
    finished = ScholarExamSession.status != "active"
    tests = (
        await db.execute(
            select(func.count(), func.sum(ScholarExamSession.score), func.sum(ScholarExamSession.total)).where(
                finished, ScholarExamSession.submitted_at >= since
            )
        )
    ).one()
    quizzes = (
        await db.execute(
            select(func.count(), func.sum(QuizAttempt.score), func.sum(QuizAttempt.total)).where(
                QuizAttempt.created_at >= since
            )
        )
    ).one()

    def by_day(column: Any) -> Any:
        return cast(func.timezone(literal_column("INTERVAL '5 hours 30 minutes'"), column), Date)

    lessons_day = await _pairs(
        db,
        select(by_day(ScholarCompletion.completed_at), func.count())
        .where(ScholarCompletion.completed_at >= since)
        .group_by(by_day(ScholarCompletion.completed_at)),
    )
    for day, value in (
        await _pairs(
            db,
            select(by_day(LessonCompletion.completed_at), func.count())
            .where(LessonCompletion.completed_at >= since)
            .group_by(by_day(LessonCompletion.completed_at)),
        )
    ).items():
        lessons_day[day] = lessons_day.get(day, 0) + value
    tests_day = await _pairs(
        db,
        select(by_day(ScholarExamSession.submitted_at), func.count())
        .where(finished, ScholarExamSession.submitted_at >= since)
        .group_by(by_day(ScholarExamSession.submitted_at)),
    )
    jobs = await _pairs(db, select(IngestionJob.status, func.count()).group_by(IngestionJob.status))
    chapters = content.chapters_by_key()
    statuses = (await db.execute(select(ScholarChapterStatus))).scalars().all()
    return {
        "days": days,
        "total_students": await count(User, student),
        "active_today": await count(User, student, User.last_active_at >= today),
        "active_range": await count(User, student, User.last_active_at >= since),
        "new_students": await count(User, student, User.created_at >= since),
        "groups": [{"grade_code": grade, "board": board, "count": total} for grade, board, total in groups],
        "lessons_completed": sum(lessons_day.values()),
        "tests_taken": int(tests[0] or 0) + int(quizzes[0] or 0),
        "average_percent": _percent((tests[1] or 0) + (quizzes[1] or 0), (tests[2] or 0) + (quizzes[2] or 0)),
        "ai_requests_today": await count(AIUsageLog, AIUsageLog.created_at >= today),
        "ai_quota_hits": await count(
            AIUsageLog, AIUsageLog.created_at >= since, AIUsageLog.status == "quota_exceeded"
        ),
        "jobs": {name: jobs.get(name, 0) for name in ("pending", "processing", "completed", "failed")},
        "content": {
            "chapters": len(chapters),
            "reviewed": sum(row.reviewed for row in statuses if row.chapter_key in chapters),
            "hidden": sum(not row.published for row in statuses if row.chapter_key in chapters),
        },
        "series": [
            {"day": day.isoformat(), "lessons": lessons_day.get(day, 0), "tests": tests_day.get(day, 0)}
            for day in (start_day + timedelta(days=offset) for offset in range(days))
        ],
    }


async def _student_rows(db: AsyncSession, rows: list[tuple[User, StudentProfile | None]]) -> list[dict[str, Any]]:
    ids = [user.id for user, _ in rows]
    lessons = await _pairs(
        db,
        select(ScholarCompletion.user_id, func.count())
        .where(ScholarCompletion.user_id.in_(ids))
        .group_by(ScholarCompletion.user_id),
    )
    for user_id, value in (
        await _pairs(
            db,
            select(LessonCompletion.user_id, func.count())
            .where(LessonCompletion.user_id.in_(ids))
            .group_by(LessonCompletion.user_id),
        )
    ).items():
        lessons[user_id] = lessons.get(user_id, 0) + value
    scores: dict[UUID, list[int]] = {}
    for model, extra in ((ScholarExamSession, ScholarExamSession.status != "active"), (QuizAttempt, true())):
        result = await db.execute(
            select(model.user_id, func.count(), func.sum(model.score), func.sum(model.total))
            .where(model.user_id.in_(ids), extra)
            .group_by(model.user_id)
        )
        for user_id, *values in result.all():
            bucket = scores.setdefault(user_id, [0, 0, 0])
            for index, value in enumerate(values):
                bucket[index] += int(value or 0)
    timed_out = await _pairs(
        db,
        select(ScholarExamSession.user_id, func.count())
        .where(ScholarExamSession.user_id.in_(ids), ScholarExamSession.status == "timed_out")
        .group_by(ScholarExamSession.user_id),
    )
    usage = select(AIUsageLog.user_id, func.count()).where(AIUsageLog.user_id.in_(ids))
    total = await _pairs(db, usage.group_by(AIUsageLog.user_id))
    today = await _pairs(
        db, usage.where(AIUsageLog.created_at >= india_day_start()).group_by(AIUsageLog.user_id)
    )
    return [
        {
            "id": user.id,
            "name": (profile.nickname if profile and profile.nickname else user.display_name),
            "email": user.email,
            "grade_code": profile.grade_code if profile else None,
            "board": profile.board if profile else None,
            "school": profile.school if profile else None,
            "created_at": user.created_at,
            "last_login_at": user.last_login_at,
            "last_logout_at": user.last_logout_at,
            "last_active_at": user.last_active_at,
            "lessons_completed": lessons.get(user.id, 0),
            "tests_taken": scores.get(user.id, [0, 0, 0])[0],
            "average_percent": _percent(*scores.get(user.id, [0, 0, 0])[1:]),
            "timed_out": timed_out.get(user.id, 0),
            "ai_today": today.get(user.id, 0),
            "ai_total": total.get(user.id, 0),
        }
        for user, profile in rows
    ]


async def list_students(
    db: AsyncSession,
    *,
    q: str | None,
    grade: str | None,
    board: str | None,
    active_within_days: int | None,
    limit: int,
    offset: int,
) -> dict[str, Any]:
    """Return a page of students, most recently active first."""
    statement = (
        select(User, StudentProfile)
        .join(StudentProfile, StudentProfile.user_id == User.id, isouter=True)
        .where(User.role == "student")
    )
    if q:
        escaped = q.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        pattern = f"%{escaped}%"
        statement = statement.where(
            or_(
                User.email.ilike(pattern, escape="\\"),
                User.display_name.ilike(pattern, escape="\\"),
                StudentProfile.nickname.ilike(pattern, escape="\\"),
            )
        )
    if grade:
        statement = statement.where(StudentProfile.grade_code == grade)
    if board:
        statement = statement.where(StudentProfile.board == board)
    if active_within_days:
        since = datetime.now(timezone.utc) - timedelta(days=active_within_days)
        statement = statement.where(User.last_active_at >= since)
    total = await db.scalar(select(func.count()).select_from(statement.subquery()))
    rows = (
        await db.execute(
            statement.order_by(User.last_active_at.desc().nulls_last(), User.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
    ).all()
    return {"total": int(total or 0), "items": await _student_rows(db, [tuple(row) for row in rows])}


async def get_student(db: AsyncSession, user_id: UUID) -> dict[str, Any]:
    """Return one student's activity. Private notes are never included, only their number."""
    user = await db.get(User, user_id)
    if user is None or user.role != "student":
        raise NotFoundError("Student not found.")
    profile = await db.get(StudentProfile, user_id)
    summary = (await _student_rows(db, [(user, profile)]))[0]
    chapters = content.chapters_by_key()
    completions = (
        await db.execute(
            select(ScholarCompletion.chapter_key, ScholarCompletion.completed_at)
            .where(ScholarCompletion.user_id == user_id)
            .order_by(ScholarCompletion.completed_at.desc())
        )
    ).all()
    exams = (
        (
            await db.execute(
                select(ScholarExamSession)
                .where(ScholarExamSession.user_id == user_id)
                .order_by(ScholarExamSession.started_at.desc())
                .limit(30)
            )
        )
        .scalars()
        .all()
    )
    usage = await _pairs(
        db, select(AIUsageLog.status, func.count()).where(AIUsageLog.user_id == user_id).group_by(AIUsageLog.status)
    )
    return {
        **summary,
        "completed": [
            {"title": chapters[key].title, "subject": chapters[key].subject_name, "completed_at": when}
            for key, when in completions
            if key in chapters
        ],
        "exams": [
            {
                "id": item.id,
                "title": item.title,
                "kind": item.kind,
                "status": item.status,
                "score": item.score,
                "total": item.total,
                "started_at": item.started_at,
            }
            for item in exams
        ],
        "ai_by_status": usage,
    }


def _status_dict(row: ScholarChapterStatus | None) -> dict[str, Any]:
    return {
        "published": row.published if row else True,
        "reviewed": row.reviewed if row else False,
        "reviewed_at": row.reviewed_at if row else None,
    }


async def get_content(db: AsyncSession) -> dict[str, Any]:
    """Return the Class 9 syllabus in the code with each chapter's status."""
    syllabus = content.load_syllabus()
    rows = {row.chapter_key: row for row in (await db.execute(select(ScholarChapterStatus))).scalars()}
    return {
        "title": syllabus.title,
        "class_code": syllabus.class_code,
        "board": syllabus.board,
        "subjects": [
            {
                "key": subject.key,
                "name": subject.name,
                "chapters": [
                    {
                        "key": chapter.key,
                        "number": chapter.number,
                        "title": chapter.title,
                        "section": chapter.section,
                        "branch": chapter.branch,
                        "page_start": chapter.page_start,
                        "page_end": chapter.page_end,
                        "topics": len(chapter.topics),
                        "questions": len(content.load_questions(chapter.key)),
                        **_status_dict(rows.get(chapter.key)),
                    }
                    for chapter in subject.chapters
                ],
            }
            for subject in syllabus.subjects
        ],
    }


async def get_chapter(db: AsyncSession, chapter_key: str) -> dict[str, Any]:
    """Return a chapter as students see it, next to the dataset text it came from."""
    chapter = content.chapters_by_key().get(chapter_key)
    if chapter is None:
        raise NotFoundError("Chapter not found.")
    raw = dict(content.load_raw_pages(chapter))
    row = await db.get(ScholarChapterStatus, chapter_key)
    return {
        "key": chapter.key,
        "title": chapter.title,
        "number": chapter.number,
        "subject": chapter.subject_name,
        "page_start": chapter.page_start,
        "page_end": chapter.page_end,
        "topics": [{"number": item.number, "title": item.title, "page": item.page} for item in chapter.topics],
        **_status_dict(row),
        "pages": [
            {
                "page": item.page,
                "blocks": [block.as_dict() for block in item.blocks],
                "lost_formulas": item.lost_formulas,
                "raw": raw.get(item.page, ""),
            }
            for item in content.load_lesson(chapter.key)
        ],
        "questions": list(content.load_questions(chapter.key)),
    }


def add_audit(
    db: AsyncSession,
    admin: User,
    action: str,
    target_type: str,
    target_id: object,
    label: str | None,
    before: dict[str, Any] | None = None,
    after: dict[str, Any] | None = None,
) -> None:
    """Record an administrator change. The caller commits it with the change itself."""
    db.add(
        AdminAuditLog(
            admin_user_id=admin.id,
            action=action,
            target_type=target_type,
            target_id=str(target_id) if target_id else None,
            target_label=(label or "")[:255] or None,
            before_json=before,
            after_json=after,
        )
    )


async def update_chapters(
    db: AsyncSession, admin: User, keys: list[str], *, published: bool | None, reviewed: bool | None
) -> int:
    """Publish, hide, or review chapters, with one audit entry per changed chapter."""
    chapters = content.chapters_by_key()
    if any(key not in chapters for key in keys):
        raise NotFoundError("Chapter not found.")
    changed = 0
    for key in dict.fromkeys(keys):
        row = await db.get(ScholarChapterStatus, key)
        if row is None:
            row = ScholarChapterStatus(chapter_key=key, published=True, reviewed=False)
            db.add(row)
        for name, value, actions in (
            ("published", published, ("chapter.unpublish", "chapter.publish")),
            ("reviewed", reviewed, ("chapter.unreview", "chapter.review")),
        ):
            old = getattr(row, name)
            if value is None or value == old:
                continue
            setattr(row, name, value)
            if name == "reviewed":
                row.reviewed_by = admin.id if value else None
                row.reviewed_at = datetime.now(timezone.utc) if value else None
            chapter = chapters[key]
            add_audit(
                db, admin, actions[int(value)], "chapter", key,
                f"{chapter.subject_name}: {chapter.title}", {name: old}, {name: value},
            )
            changed += 1
    await db.commit()
    return changed


async def list_audit_logs(
    db: AsyncSession,
    *,
    admin_user_id: UUID | None,
    action: str | None,
    target_type: str | None,
    date_from: date | None,
    date_to: date | None,
    limit: int,
    offset: int,
) -> dict[str, Any]:
    """Return administrator changes, newest first."""
    statement = select(AdminAuditLog, User.email).join(User, User.id == AdminAuditLog.admin_user_id, isouter=True)
    if admin_user_id:
        statement = statement.where(AdminAuditLog.admin_user_id == admin_user_id)
    if action:
        statement = statement.where(AdminAuditLog.action == action)
    if target_type:
        statement = statement.where(AdminAuditLog.target_type == target_type)
    if date_from:
        statement = statement.where(AdminAuditLog.created_at >= india_day_start(date_from))
    if date_to:
        statement = statement.where(AdminAuditLog.created_at < india_day_start(date_to + timedelta(days=1)))
    total = await db.scalar(select(func.count()).select_from(statement.subquery()))
    rows = (
        await db.execute(
            statement.order_by(AdminAuditLog.created_at.desc(), AdminAuditLog.id).limit(limit).offset(offset)
        )
    ).all()
    actions = (await db.execute(select(AdminAuditLog.action).distinct().order_by(AdminAuditLog.action))).scalars()
    return {
        "total": int(total or 0),
        "actions": list(actions),
        "items": [
            {
                "id": log.id,
                "admin_email": email,
                "action": log.action,
                "target_type": log.target_type,
                "target_label": log.target_label,
                "before": log.before_json,
                "after": log.after_json,
                "created_at": log.created_at,
            }
            for log, email in rows
        ],
    }
