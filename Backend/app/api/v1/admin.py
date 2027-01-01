"""Administrator console routes."""

from datetime import date
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_db, require_admin
from app.models.user import User
from app.services import admin_service

router = APIRouter(prefix="/admin", tags=["admin"])


class ChapterStatusUpdate(BaseModel):
    keys: list[str] = Field(min_length=1, max_length=200)
    published: bool | None = None
    reviewed: bool | None = None


@router.get("/overview")
async def overview(
    days: int = Query(default=7, ge=1, le=90),
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    return await admin_service.get_overview(db, days)


@router.get("/students")
async def students(
    q: str | None = Query(default=None, max_length=120),
    grade: str | None = Query(default=None, max_length=20),
    board: str | None = Query(default=None, max_length=100),
    active_within_days: int | None = Query(default=None, ge=1, le=365),
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    return await admin_service.list_students(
        db, q=q, grade=grade, board=board, active_within_days=active_within_days, limit=limit, offset=offset
    )


@router.get("/students/{user_id}")
async def student(
    user_id: UUID, admin: User = Depends(require_admin), db: AsyncSession = Depends(get_db)
) -> dict[str, Any]:
    return await admin_service.get_student(db, user_id)


@router.get("/content")
async def class_content(
    admin: User = Depends(require_admin), db: AsyncSession = Depends(get_db)
) -> dict[str, Any]:
    return await admin_service.get_content(db)


@router.get("/content/{chapter_key}")
async def chapter_content(
    chapter_key: str, admin: User = Depends(require_admin), db: AsyncSession = Depends(get_db)
) -> dict[str, Any]:
    return await admin_service.get_chapter(db, chapter_key)


@router.patch("/content")
async def update_content(
    payload: ChapterStatusUpdate,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict[str, int]:
    changed = await admin_service.update_chapters(
        db, admin, payload.keys, published=payload.published, reviewed=payload.reviewed
    )
    return {"changed": changed}


@router.get("/audit-logs")
async def audit_logs(
    admin_user_id: UUID | None = None,
    action: str | None = Query(default=None, max_length=64),
    target_type: str | None = Query(default=None, max_length=40),
    date_from: date | None = Query(default=None, alias="from"),
    date_to: date | None = Query(default=None, alias="to"),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    return await admin_service.list_audit_logs(
        db,
        admin_user_id=admin_user_id,
        action=action,
        target_type=target_type,
        date_from=date_from,
        date_to=date_to,
        limit=limit,
        offset=offset,
    )
