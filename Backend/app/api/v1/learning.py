"""Authenticated student learning profile, catalog, progress, quiz, and reward routes."""

from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_current_user, get_db
from app.models.user import User
from app.schemas.learning import (
	ChapterContentOut,
	ClassCatalogOut,
	ProgressOut,
	ProgressUpdate,
	QuizAttemptCreate,
	QuizAttemptOut,
	RewardOut,
	StudentProfileOut,
	StudentProfileUpdate,
)
from app.services import learning_service

router = APIRouter(prefix="/learning", tags=["learning"])


@router.get("/profile", response_model=StudentProfileOut | None)
async def get_profile(
	user: User = Depends(get_current_user),
	db: AsyncSession = Depends(get_db),
) -> StudentProfileOut | None:
	return await learning_service.get_profile(db, user.id)


@router.patch("/profile", response_model=StudentProfileOut)
async def update_profile(
	payload: StudentProfileUpdate,
	user: User = Depends(get_current_user),
	db: AsyncSession = Depends(get_db),
) -> StudentProfileOut:
	return await learning_service.update_profile(db, user.id, payload)


@router.get("/catalog/{class_code}", response_model=ClassCatalogOut)
async def get_class_catalog(
	class_code: str,
	user: User = Depends(get_current_user),
	db: AsyncSession = Depends(get_db),
) -> ClassCatalogOut:
	return await learning_service.get_class_catalog(db, class_code)


@router.get("/chapters/{chapter_id}/content", response_model=ChapterContentOut)
async def get_chapter_content(
	chapter_id: UUID,
	user: User = Depends(get_current_user),
	db: AsyncSession = Depends(get_db),
) -> ChapterContentOut:
	return await learning_service.get_chapter_content(db, chapter_id)


@router.get("/progress", response_model=list[ProgressOut])
async def list_progress(
	user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> list[ProgressOut]:
	return await learning_service.list_progress(db, user.id)


@router.post("/progress/complete", response_model=ProgressOut)
async def update_progress(
	payload: ProgressUpdate,
	user: User = Depends(get_current_user),
	db: AsyncSession = Depends(get_db),
) -> ProgressOut:
	return await learning_service.update_progress(
		db, user.id, payload.chapter_id, payload.topic_id, payload.completed
	)


@router.post(
	"/quiz-attempts",
	response_model=QuizAttemptOut,
	status_code=status.HTTP_201_CREATED,
)
async def create_quiz_attempt(
	payload: QuizAttemptCreate,
	user: User = Depends(get_current_user),
	db: AsyncSession = Depends(get_db),
) -> QuizAttemptOut:
	return await learning_service.save_quiz_attempt(db, user.id, payload)


@router.get("/quiz-attempts", response_model=list[QuizAttemptOut])
async def list_quiz_attempts(
	user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> list[QuizAttemptOut]:
	return await learning_service.list_quiz_attempts(db, user.id)


@router.get("/rewards", response_model=list[RewardOut])
async def list_rewards(
	user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> list[RewardOut]:
	return await learning_service.get_rewards(db, user.id)