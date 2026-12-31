"""Database queries for LKG-5 Little Explorers state and activity counts."""

from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.chapter import Chapter
from app.models.explorers_state import ExplorersState
from app.models.quiz_attempt import QuizAttempt
from app.models.subject import Subject
from app.models.syllabus import Syllabus


async def get_explorers_state(
    db: AsyncSession, user_id: UUID, grade_code: str, board: str
) -> ExplorersState | None:
    result = await db.execute(
        select(ExplorersState).where(
            ExplorersState.user_id == user_id,
            ExplorersState.grade_code == grade_code,
            ExplorersState.board == board,
        )
    )
    return result.scalar_one_or_none()


async def get_distinct_quiz_chapter_count(db: AsyncSession, user_id: UUID) -> int:
    result = await db.execute(
        select(func.count(func.distinct(QuizAttempt.chapter_id)))
        .join(Chapter, QuizAttempt.chapter_id == Chapter.id)
        .join(Subject, Chapter.subject_id == Subject.id)
        .join(Syllabus, Subject.syllabus_id == Syllabus.id)
        .where(QuizAttempt.user_id == user_id, Syllabus.published.is_(True))
    )
    return int(result.scalar_one())
