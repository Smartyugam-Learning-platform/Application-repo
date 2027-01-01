"""Student profile, catalog, progress, quiz-attempt, and reward services."""

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import DomainError, NotFoundError
from app.db.repositories import learning as learning_repository
from app.models.lesson_completion import LessonCompletion
from app.models.quiz_attempt import QuizAttempt
from app.models.student_profile import StudentProfile
from app.models.student_reward import StudentReward
from app.schemas.learning import (
    ChapterContentOut,
    ClassCatalogOut,
    LearningPageOut,
    ProgressOut,
    QuizAttemptCreate,
    QuizAttemptOut,
    RewardOut,
    StudentProfileOut,
    StudentProfileUpdate,
    SyllabusOut,
)
from app.services import class09_content


async def get_profile(db: AsyncSession, user_id: UUID) -> StudentProfileOut | None:
    """Return the authenticated user's student profile if it exists."""
    profile = await learning_repository.get_student_profile(db, user_id)
    if profile is None:
        return None
    return StudentProfileOut.model_validate(profile)


async def update_profile(
    db: AsyncSession, user_id: UUID, payload: StudentProfileUpdate
) -> StudentProfileOut:
    """Update or create the authenticated user's student profile."""
    profile = await learning_repository.get_student_profile(db, user_id)
    updates = payload.model_dump(exclude_unset=True)
    if profile is None:
        profile = StudentProfile(user_id=user_id)
        db.add(profile)
    else:
        locked_grade = profile.grade_code
        locked_board = profile.board
        if (
            locked_grade
            and "grade_code" in updates
            and updates["grade_code"] is not None
            and updates["grade_code"] != locked_grade
        ) or (
            locked_board
            and "board" in updates
            and updates["board"] is not None
            and updates["board"] != locked_board
        ):
            raise DomainError(
                "Standard and syllabus are locked once set.",
                code="profile_track_locked",
                status_code=409,
            )
    syllabus = class09_content.load_syllabus()
    if updates.get("grade_code", profile.grade_code) == syllabus.class_code:
        # Class 9 has one syllabus, so there is no board to choose.
        if updates.get("board") not in (None, syllabus.board):
            raise DomainError(
                f"Only the {syllabus.board} syllabus is available for Class 9.",
                code="board_unavailable",
                status_code=422,
            )
        updates["board"] = syllabus.board
    for field, value in updates.items():
        setattr(profile, field, value)
    profile.updated_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(profile)
    return StudentProfileOut.model_validate(profile)


async def get_class_catalog(
    db: AsyncSession, class_code: str, board: str | None = None
) -> ClassCatalogOut:
    """Assemble a class catalog from published syllabi and completed document pages."""
    syllabi = await learning_repository.get_published_catalog(
        db, class_code, board=board
    ) if board else await learning_repository.get_published_catalog(db, class_code)
    pages = await learning_repository.get_completed_document_pages(
        db, [syllabus.id for syllabus in syllabi]
    )
    page_outputs = [
        LearningPageOut(
            syllabus_id=syllabus_id,
            document_id=document.id,
            document_title=document.title,
            page_number=page.page_number,
            text=page.content,
            section_title=None,
        )
        for page, document, syllabus_id in pages
    ]
    return ClassCatalogOut(
        class_code=class_code,
        syllabi=[SyllabusOut.model_validate(syllabus) for syllabus in syllabi],
        document_pages=page_outputs,
    )


async def get_chapter_content(db: AsyncSession, chapter_id: UUID) -> ChapterContentOut:
    """Return source pages from completed documents in the chapter's published syllabus."""
    chapter_row = await learning_repository.get_published_chapter(db, chapter_id)
    if chapter_row is None:
        raise NotFoundError("Chapter not found.")
    chapter, syllabus = chapter_row
    pages = await learning_repository.get_completed_document_pages(db, [syllabus.id])
    return ChapterContentOut(
        chapter_id=chapter.id,
        title=chapter.title,
        syllabus_id=syllabus.id,
        pages=[
            LearningPageOut(
                syllabus_id=syllabus_id,
                document_id=document.id,
                document_title=document.title,
                page_number=page.page_number,
                text=page.content,
            )
            for page, document, syllabus_id in pages
        ],
    )


async def list_progress(db: AsyncSession, user_id: UUID) -> list[ProgressOut]:
    """List the authenticated user's progress for published lessons."""
    items = await learning_repository.get_user_progress(db, user_id)
    return [ProgressOut.model_validate(item) for item in items]


async def update_progress(
    db: AsyncSession, user_id: UUID, chapter_id: UUID, topic_id: UUID | None, completed: bool
) -> ProgressOut:
    """Toggle a user's completion record after validating published lesson access."""
    chapter_row = await learning_repository.get_published_chapter_with_topic(
        db, chapter_id, topic_id
    )
    if chapter_row is None:
        raise NotFoundError("Published lesson not found.")
    existing = await learning_repository.find_user_progress(db, user_id, chapter_id, topic_id)
    if not completed:
        if existing is not None:
            await db.delete(existing)
            await db.commit()
        return ProgressOut(
            id=existing.id if existing else None,
            chapter_id=chapter_id,
            topic_id=topic_id,
            completed_at=None,
            completed=False,
        )
    if existing is None:
        existing = LessonCompletion(
            user_id=user_id,
            chapter_id=chapter_id,
            topic_id=topic_id,
        )
        db.add(existing)
    else:
        existing.completed_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(existing)
    return ProgressOut.model_validate(existing)


async def save_quiz_attempt(
    db: AsyncSession,
    user_id: UUID,
    payload: QuizAttemptCreate,
    *,
    idempotency_key: str | None = None,
) -> QuizAttemptOut:
    """Persist a quiz attempt owned by the authenticated user idempotently."""
    if payload.total == 0 or payload.score > payload.total:
        raise DomainError(
            "Quiz score must be between zero and the total number of questions.",
            code="invalid_quiz_score",
            status_code=422,
        )
    chapter_row = await learning_repository.get_published_chapter_with_topic(
        db, payload.chapter_id, payload.topic_id
    )
    if chapter_row is None:
        raise NotFoundError("Published lesson not found.")
    effective_key = idempotency_key or payload.idempotency_key
    if effective_key:
        existing = await learning_repository.find_quiz_attempt_by_idempotency(
            db, user_id, effective_key
        )
        if existing is not None:
            return QuizAttemptOut.model_validate(existing)
    attempt = QuizAttempt(
        user_id=user_id,
        chapter_id=payload.chapter_id,
        topic_id=payload.topic_id,
        score=payload.score,
        total=payload.total,
        answers=payload.answers,
        idempotency_key=effective_key,
    )
    db.add(attempt)
    await db.commit()
    await db.refresh(attempt)
    return QuizAttemptOut.model_validate(attempt)


async def list_quiz_attempts(db: AsyncSession, user_id: UUID) -> list[QuizAttemptOut]:
    """List only the authenticated user's quiz attempts."""
    attempts = await learning_repository.get_quiz_attempts(db, user_id)
    return [QuizAttemptOut.model_validate(attempt) for attempt in attempts]


async def get_rewards(db: AsyncSession, user_id: UUID) -> list[RewardOut]:
    """Compute and idempotently unlock progress milestone rewards."""
    completion_count = await learning_repository.get_completion_count(db, user_id)
    milestones = ((1, "first_lesson"), (5, "five_lessons"), (10, "ten_lessons"))
    for threshold, reward_key in milestones:
        if completion_count >= threshold:
            reward = await learning_repository.find_reward(db, user_id, reward_key)
            if reward is None:
                db.add(StudentReward(user_id=user_id, reward_key=reward_key))
    await db.commit()
    rewards = await learning_repository.get_student_rewards(db, user_id)
    return [RewardOut.model_validate(reward) for reward in rewards]
