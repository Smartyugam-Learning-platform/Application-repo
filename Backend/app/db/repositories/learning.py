"""User-scoped queries for learning profiles, catalogs, progress, quizzes, and rewards."""

from uuid import UUID

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.chapter import Chapter
from app.models.document import Document
from app.models.document_page import DocumentPage
from app.models.lesson_completion import LessonCompletion
from app.models.quiz_attempt import QuizAttempt
from app.models.student_profile import StudentProfile
from app.models.student_reward import StudentReward
from app.models.subject import Subject
from app.models.syllabus import Syllabus
from app.models.topic import Topic


def _catalog_options(statement):
    return statement.options(
        selectinload(Syllabus.subjects)
        .selectinload(Subject.chapters)
        .selectinload(Chapter.topics)
    )


async def get_student_profile(db: AsyncSession, user_id: UUID) -> StudentProfile | None:
    return await db.get(StudentProfile, user_id)


async def get_published_catalog(
    db: AsyncSession, class_code: str, board: str | None = None
) -> list[Syllabus]:
    statement = select(Syllabus).where(
        Syllabus.class_code == class_code,
        Syllabus.published.is_(True),
    )
    if board:
        statement = statement.where(
            or_(Syllabus.board == board, Syllabus.board.is_(None))
        )
    result = await db.execute(_catalog_options(statement.order_by(Syllabus.title)))
    return list(result.scalars().unique().all())


async def find_quiz_attempt_by_idempotency(
    db: AsyncSession, user_id: UUID, idempotency_key: str
) -> QuizAttempt | None:
    result = await db.execute(
        select(QuizAttempt).where(
            QuizAttempt.user_id == user_id,
            QuizAttempt.idempotency_key == idempotency_key,
        )
    )
    return result.scalar_one_or_none()


async def get_published_chapter(
    db: AsyncSession, chapter_id: UUID
) -> tuple[Chapter, Syllabus] | None:
    result = await db.execute(
        select(Chapter, Syllabus)
        .join(Subject, Chapter.subject_id == Subject.id)
        .join(Syllabus, Subject.syllabus_id == Syllabus.id)
        .where(Chapter.id == chapter_id, Syllabus.published.is_(True))
    )
    return result.one_or_none()


async def get_completed_document_pages(
    db: AsyncSession, syllabus_ids: list[UUID]
) -> list[tuple[DocumentPage, Document, UUID]]:
    if not syllabus_ids:
        return []
    result = await db.execute(
        select(DocumentPage, Document, Document.syllabus_id)
        .join(Document, DocumentPage.document_id == Document.id)
        .where(
            Document.syllabus_id.in_(syllabus_ids),
            Document.status == "completed",
        )
        .order_by(Document.syllabus_id, Document.title, DocumentPage.page_number)
    )
    return list(result.all())


async def get_user_progress(db: AsyncSession, user_id: UUID) -> list[LessonCompletion]:
    result = await db.execute(
        select(LessonCompletion)
        .join(Chapter, LessonCompletion.chapter_id == Chapter.id)
        .join(Subject, Chapter.subject_id == Subject.id)
        .join(Syllabus, Subject.syllabus_id == Syllabus.id)
        .where(LessonCompletion.user_id == user_id, Syllabus.published.is_(True))
        .order_by(LessonCompletion.completed_at.desc())
    )
    return list(result.scalars().all())


async def find_user_progress(
    db: AsyncSession, user_id: UUID, chapter_id: UUID, topic_id: UUID | None
) -> LessonCompletion | None:
    statement = select(LessonCompletion).where(
        LessonCompletion.user_id == user_id,
        LessonCompletion.chapter_id == chapter_id,
    )
    if topic_id is None:
        statement = statement.where(LessonCompletion.topic_id.is_(None))
    else:
        statement = statement.where(LessonCompletion.topic_id == topic_id)
    result = await db.execute(statement)
    return result.scalar_one_or_none()


async def get_quiz_attempts(db: AsyncSession, user_id: UUID) -> list[QuizAttempt]:
    result = await db.execute(
        select(QuizAttempt)
        .join(Chapter, QuizAttempt.chapter_id == Chapter.id)
        .join(Subject, Chapter.subject_id == Subject.id)
        .join(Syllabus, Subject.syllabus_id == Syllabus.id)
        .where(QuizAttempt.user_id == user_id)
        .where(Syllabus.published.is_(True))
        .order_by(QuizAttempt.created_at.desc())
    )
    return list(result.scalars().all())


async def get_student_rewards(db: AsyncSession, user_id: UUID) -> list[StudentReward]:
    result = await db.execute(
        select(StudentReward)
        .where(StudentReward.user_id == user_id)
        .order_by(StudentReward.unlocked_at.desc())
    )
    return list(result.scalars().all())


async def get_completion_count(db: AsyncSession, user_id: UUID) -> int:
    from sqlalchemy import func

    result = await db.execute(
        select(func.count(LessonCompletion.id))
        .join(Chapter, LessonCompletion.chapter_id == Chapter.id)
        .join(Subject, Chapter.subject_id == Subject.id)
        .join(Syllabus, Subject.syllabus_id == Syllabus.id)
        .where(LessonCompletion.user_id == user_id, Syllabus.published.is_(True))
    )
    return int(result.scalar_one())


async def find_reward(db: AsyncSession, user_id: UUID, reward_key: str) -> StudentReward | None:
    result = await db.execute(
        select(StudentReward).where(
            StudentReward.user_id == user_id,
            StudentReward.reward_key == reward_key,
        )
    )
    return result.scalar_one_or_none()


async def get_published_chapter_with_topic(
    db: AsyncSession, chapter_id: UUID, topic_id: UUID | None
) -> tuple[Chapter, Syllabus] | None:
    chapter_row = await get_published_chapter(db, chapter_id)
    if chapter_row is None or topic_id is None:
        return chapter_row
    result = await db.execute(select(Topic).where(Topic.id == topic_id, Topic.chapter_id == chapter_id))
    if result.scalar_one_or_none() is None:
        return None
    return chapter_row
