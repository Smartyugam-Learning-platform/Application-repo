"""Authenticated syllabus listing and admin curriculum management routes."""

from uuid import UUID

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_current_user, get_db, require_admin
from app.models.user import User
from app.schemas.syllabus import SyllabusCreate, SyllabusOut, SyllabusUpdate
from app.services import syllabus_service

router = APIRouter(prefix="/syllabi", tags=["syllabi"])


@router.get("", response_model=list[SyllabusOut])
async def list_syllabi(
	user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> list[SyllabusOut]:
	items = await syllabus_service.list_syllabi(db, published_only=user.role != "admin")
	return [SyllabusOut.model_validate(item) for item in items]


@router.get("/{syllabus_id}", response_model=SyllabusOut)
async def get_syllabus(
	syllabus_id: UUID,
	user: User = Depends(get_current_user),
	db: AsyncSession = Depends(get_db),
) -> SyllabusOut:
	item = await syllabus_service.get_syllabus(
		db, syllabus_id, published_only=user.role != "admin"
	)
	return SyllabusOut.model_validate(item)


@router.post("", response_model=SyllabusOut, status_code=status.HTTP_201_CREATED)
async def create_syllabus(
	payload: SyllabusCreate,
	admin: User = Depends(require_admin),
	db: AsyncSession = Depends(get_db),
) -> SyllabusOut:
	return SyllabusOut.model_validate(
		await syllabus_service.create_syllabus(db, admin.id, payload)
	)


@router.patch("/{syllabus_id}", response_model=SyllabusOut)
async def update_syllabus(
	syllabus_id: UUID,
	payload: SyllabusUpdate,
	admin: User = Depends(require_admin),
	db: AsyncSession = Depends(get_db),
) -> SyllabusOut:
	return SyllabusOut.model_validate(
		await syllabus_service.update_syllabus(db, syllabus_id, payload)
	)


@router.delete("/{syllabus_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_syllabus(
	syllabus_id: UUID,
	admin: User = Depends(require_admin),
	db: AsyncSession = Depends(get_db),
) -> Response:
	await syllabus_service.delete_syllabus(db, syllabus_id)
	return Response(status_code=status.HTTP_204_NO_CONTENT)
