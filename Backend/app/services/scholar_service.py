"""Catalog, lesson, reading state, notes, and planner services for Class 9.

Lessons come from the content files. The database holds only the student's own data.
"""

from datetime import date, datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import DomainError, ForbiddenError, NotFoundError
from app.models.ai_usage_log import AIUsageLog
from app.models.scholar_chapter_status import ScholarChapterStatus
from app.models.scholar_completion import ScholarCompletion
from app.models.scholar_note import ScholarNote
from app.models.scholar_state import ScholarState
from app.models.scholar_task import ScholarTask
from app.models.student_profile import StudentProfile
from app.models.user import User
from app.schemas.scholar import (
    CatalogChapter,
    CatalogOut,
    CatalogSubject,
    CatalogTopic,
    LessonBlockPage,
    LessonOut,
    NoteOut,
    StateOut,
    TaskCreate,
    TaskOut,
    TaskUpdate,
)
from app.services import class09_content as content
from app.services.class09_content import ContentChapter, ContentSubject

CLASS_CODE = "class-09"
TUTOR_DAILY_LIMIT = 100
# The simulations in Frontend/src/labs/registry.tsx. The card activities in games.ts use their
# chapter key as the id. Each has the same number of challenges.
LAB_IDS = frozenset(
    {"motion", "float", "circuit", "light", "sound", "atom", "plane", "ladder", "averages", "dice"}
)
LAB_CHALLENGES = 3
INDIA = timezone(timedelta(hours=5, minutes=30))


def india_today() -> date:
    """Return the current date for students in India."""
    return datetime.now(INDIA).date()


def india_day_start(day: date | None = None) -> datetime:
    """Return midnight in India as an aware timestamp."""
    value = day or india_today()
    return datetime(value.year, value.month, value.day, tzinfo=INDIA)


async def require_profile(db: AsyncSession, user: User) -> StudentProfile:
    """Return the student's Class 9 profile, or refuse access."""
    profile = await db.get(StudentProfile, user.id)
    if profile is None or not profile.grade_code:
        raise DomainError(
            "Finish your profile setup first.", code="profile_incomplete", status_code=409
        )
    if profile.grade_code != CLASS_CODE:
        raise ForbiddenError("This page is for Class 9 students.")
    return profile


async def hidden_keys(db: AsyncSession) -> set[str]:
    """Return chapters an administrator has unpublished."""
    result = await db.execute(
        select(ScholarChapterStatus.chapter_key).where(ScholarChapterStatus.published.is_(False))
    )
    return set(result.scalars().all())


async def visible_subjects(db: AsyncSession) -> list[tuple[ContentSubject, list[ContentChapter]]]:
    """Return subjects with the chapters students may open."""
    syllabus = content.load_syllabus()
    hidden = await hidden_keys(db)
    return [
        (subject, [chapter for chapter in subject.chapters if chapter.key not in hidden])
        for subject in syllabus.subjects
    ]


async def _state(db: AsyncSession, user_id: UUID) -> ScholarState:
    """Return the student's row, locked until the caller commits, creating it the first time."""
    await db.execute(insert(ScholarState).values(user_id=user_id).on_conflict_do_nothing())
    return await db.get_one(ScholarState, user_id, with_for_update=True, populate_existing=True)


def current_streak(state: ScholarState | None) -> int:
    """Return the streak, or zero when the student missed a day."""
    if state is None or state.last_study_date is None:
        return 0
    return state.streak_days if (india_today() - state.last_study_date).days <= 1 else 0


async def record_study(db: AsyncSession, user_id: UUID) -> ScholarState:
    """Count today as a study day. The caller commits."""
    state = await _state(db, user_id)
    today = india_today()
    if state.last_study_date != today:
        yesterday = state.last_study_date == today - timedelta(days=1)
        state.streak_days = state.streak_days + 1 if yesterday else 1
        state.last_study_date = today
    return state


def _chapter_out(chapter: ContentChapter, completed: bool, last_page: int | None) -> CatalogChapter:
    return CatalogChapter(
        key=chapter.key,
        title=chapter.title,
        number=chapter.number,
        section=chapter.section,
        branch=chapter.branch,
        theme=chapter.theme,
        page_start=chapter.page_start,
        page_end=chapter.page_end,
        topics=[
            CatalogTopic(key=topic.key, title=topic.title, number=topic.number, page=topic.page)
            for topic in chapter.topics
        ],
        question_count=len(content.load_questions(chapter.key)),
        completed=completed,
        last_page=last_page,
    )


async def completed_keys(db: AsyncSession, user_id: UUID) -> set[str]:
    """Return keys of chapters the student marked complete."""
    result = await db.execute(
        select(ScholarCompletion.chapter_key).where(ScholarCompletion.user_id == user_id)
    )
    return set(result.scalars().all())


async def get_catalog(db: AsyncSession, user: User) -> CatalogOut:
    """Return the subjects, chapters, topics, and the student's progress."""
    await require_profile(db, user)
    subjects = await visible_subjects(db)
    done = await completed_keys(db, user.id)
    state = await db.get(ScholarState, user.id)
    reading = state.reading if state else {}
    syllabus = content.load_syllabus()
    return CatalogOut(
        class_code=CLASS_CODE,
        board=syllabus.board,
        title=syllabus.title,
        subjects=[
            CatalogSubject(
                key=subject.key,
                name=subject.name,
                chapters=[
                    _chapter_out(chapter, chapter.key in done, reading.get(chapter.key))
                    for chapter in chapters
                ],
            )
            for subject, chapters in subjects
        ],
    )


async def require_chapter(
    db: AsyncSession, user: User, chapter_key: str
) -> tuple[ContentSubject, list[ContentChapter], ContentChapter]:
    """Return a chapter the student may open, with its subject's visible chapters."""
    await require_profile(db, user)
    for subject, chapters in await visible_subjects(db):
        for chapter in chapters:
            if chapter.key == chapter_key:
                return subject, chapters, chapter
    raise NotFoundError("Chapter not found.")


async def get_lesson(db: AsyncSession, user: User, chapter_key: str) -> LessonOut:
    """Return one chapter as structured textbook pages."""
    subject, chapters, chapter = await require_chapter(db, user, chapter_key)
    done = await completed_keys(db, user.id)
    state = await db.get(ScholarState, user.id)
    position = chapters.index(chapter)
    return LessonOut(
        chapter=_chapter_out(
            chapter, chapter.key in done, (state.reading if state else {}).get(chapter.key)
        ),
        subject=subject.name,
        previous_key=chapters[position - 1].key if position else None,
        next_key=chapters[position + 1].key if position + 1 < len(chapters) else None,
        pages=[
            LessonBlockPage(page=item.page, blocks=[block.as_dict() for block in item.blocks])
            for item in content.load_lesson(chapter.key)
        ],
    )


async def set_completed(db: AsyncSession, user: User, chapter_key: str, completed: bool) -> bool:
    """Mark a chapter complete or not complete."""
    _, _, chapter = await require_chapter(db, user, chapter_key)
    row = await db.get(ScholarCompletion, (user.id, chapter.key))
    if completed and row is None:
        db.add(ScholarCompletion(user_id=user.id, chapter_key=chapter.key))
        state = await record_study(db, user.id)
        state.last_chapter_key = chapter.key
    elif not completed and row is not None:
        await db.delete(row)
    await db.commit()
    return completed


async def tutor_used_today(db: AsyncSession, user_id: UUID) -> int:
    """Count answered tutor questions since midnight in India."""
    used = await db.scalar(
        select(func.count())
        .select_from(AIUsageLog)
        .where(
            AIUsageLog.user_id == user_id,
            AIUsageLog.status == "ok",
            AIUsageLog.created_at >= india_day_start(),
        )
    )
    return int(used or 0)


async def get_state(db: AsyncSession, user: User) -> StateOut:
    """Return reading positions, streak, goals, and remaining tutor questions."""
    await require_profile(db, user)
    chapters = {item.key for _, group in await visible_subjects(db) for item in group}
    done = await completed_keys(db, user.id) & chapters
    state = await db.get(ScholarState, user.id)
    goals = (
        (
            await db.execute(
                select(ScholarTask.done_at).where(
                    ScholarTask.user_id == user.id, ScholarTask.due_date == india_today()
                )
            )
        )
        .scalars()
        .all()
    )
    return StateOut(
        streak_days=current_streak(state),
        last_chapter_key=state.last_chapter_key if state and state.last_chapter_key in chapters else None,
        reading=state.reading if state else {},
        pages_read={key: len(pages) for key, pages in state.seen.items()} if state else {},
        completed_chapters=len(done),
        total_chapters=len(chapters),
        goals_done=sum(item is not None for item in goals),
        goals_total=len(goals),
        tutor_remaining=max(0, TUTOR_DAILY_LIMIT - await tutor_used_today(db, user.id)),
        labs=state.labs if state else {},
    )


async def save_lab(db: AsyncSession, user: User, lab_id: str, done: list[int]) -> None:
    """Add finished challenges to an experiment. Finished challenges are never removed."""
    await require_profile(db, user)
    known = lab_id in LAB_IDS or lab_id in content.chapters_by_key()
    if not known or any(not 0 <= number < LAB_CHALLENGES for number in done):
        raise NotFoundError("Experiment not found.")
    state = await record_study(db, user.id)
    state.labs = {**state.labs, lab_id: sorted({*state.labs.get(lab_id, []), *done})}
    await db.commit()


async def save_position(db: AsyncSession, user: User, chapter_key: str, page: int) -> None:
    """Remember the page a student is reading and count the study day."""
    _, _, chapter = await require_chapter(db, user, chapter_key)
    low, high = chapter.page_start, chapter.page_end
    state = await record_study(db, user.id)
    page = min(max(page, low), high)
    state.reading = {**(state.reading or {}), chapter.key: page}
    seen = state.seen.get(chapter.key, [])
    if page not in seen:
        state.seen = {**state.seen, chapter.key: sorted([*seen, page])}
    state.last_chapter_key = chapter.key
    await db.commit()


async def list_notes(db: AsyncSession, user: User) -> list[NoteOut]:
    """Return the student's non-empty notes, newest first."""
    result = await db.execute(
        select(ScholarNote)
        .where(ScholarNote.user_id == user.id, ScholarNote.content != "")
        .order_by(ScholarNote.updated_at.desc())
    )
    return [NoteOut.model_validate(note) for note in result.scalars().all()]


async def get_note(db: AsyncSession, user: User, lesson_key: str) -> NoteOut:
    """Return one note, or an empty one."""
    note = await db.scalar(
        select(ScholarNote).where(ScholarNote.user_id == user.id, ScholarNote.lesson_key == lesson_key)
    )
    return NoteOut.model_validate(note) if note else NoteOut(lesson_key=lesson_key, content="")


async def save_note(db: AsyncSession, user: User, lesson_key: str, text: str) -> NoteOut:
    """Create or replace the student's note for a chapter."""
    _, _, chapter = await require_chapter(db, user, lesson_key)
    key = chapter.key
    note = await db.scalar(
        select(ScholarNote).where(ScholarNote.user_id == user.id, ScholarNote.lesson_key == key)
    )
    if note is None:
        note = ScholarNote(user_id=user.id, lesson_key=key)
        db.add(note)
    note.content = text
    note.updated_at = datetime.now(timezone.utc)
    await db.commit()
    return NoteOut.model_validate(note)


def _task_out(task: ScholarTask) -> TaskOut:
    return TaskOut(
        id=task.id,
        title=task.title,
        subject=task.subject,
        due_date=task.due_date,
        high_priority=task.high_priority,
        is_exam=task.is_exam,
        done=task.done_at is not None,
    )


async def list_tasks(db: AsyncSession, user: User) -> list[TaskOut]:
    """Return planner tasks in date order."""
    result = await db.execute(
        select(ScholarTask)
        .where(ScholarTask.user_id == user.id)
        .order_by(ScholarTask.due_date, ScholarTask.high_priority.desc(), ScholarTask.created_at)
    )
    return [_task_out(task) for task in result.scalars().all()]


async def create_task(db: AsyncSession, user: User, payload: TaskCreate) -> TaskOut:
    """Add a planner task."""
    count = await db.scalar(
        select(func.count()).select_from(ScholarTask).where(ScholarTask.user_id == user.id)
    )
    if (count or 0) >= 500:
        raise DomainError("Delete some old tasks first.", code="too_many_tasks", status_code=422)
    task = ScholarTask(user_id=user.id, **payload.model_dump())
    db.add(task)
    await db.commit()
    return _task_out(task)


async def _own_task(db: AsyncSession, user: User, task_id: UUID) -> ScholarTask:
    task = await db.get(ScholarTask, task_id)
    if task is None or task.user_id != user.id:
        raise NotFoundError("Task not found.")
    return task


async def update_task(db: AsyncSession, user: User, task_id: UUID, payload: TaskUpdate) -> TaskOut:
    """Change a task or tick it off."""
    task = await _own_task(db, user, task_id)
    data = payload.model_dump(exclude_unset=True)
    done = data.pop("done", None)
    for key, value in data.items():
        if value is not None or key == "subject":
            setattr(task, key, value)
    if done is not None:
        task.done_at = (task.done_at or datetime.now(timezone.utc)) if done else None
        if done:
            await record_study(db, user.id)
    await db.commit()
    return _task_out(task)


async def delete_task(db: AsyncSession, user: User, task_id: UUID) -> None:
    """Delete a planner task."""
    await _own_task(db, user, task_id)
    await db.execute(delete(ScholarTask).where(ScholarTask.id == task_id))
    await db.commit()
