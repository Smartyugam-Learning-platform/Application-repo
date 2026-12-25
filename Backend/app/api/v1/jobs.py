"""Admin-only ingestion job status routes."""

from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_db, require_admin
from app.models.ingestion_job import IngestionJob
from app.models.user import User
from app.schemas.job import IngestionJobOut

router = APIRouter(prefix="/jobs", tags=["jobs"])


@router.get("", response_model=list[IngestionJobOut])
async def list_jobs(
	admin: User = Depends(require_admin), db: AsyncSession = Depends(get_db)
) -> list[IngestionJobOut]:
	result = await db.execute(select(IngestionJob).order_by(IngestionJob.created_at.desc()))
	return [IngestionJobOut.model_validate(job) for job in result.scalars().all()]


@router.get("/{job_id}", response_model=IngestionJobOut)
async def get_job(
	job_id: UUID,
	admin: User = Depends(require_admin),
	db: AsyncSession = Depends(get_db),
) -> IngestionJobOut:
	job = await db.get(IngestionJob, job_id)
	if job is None:
		from app.core.exceptions import NotFoundError
		raise NotFoundError("Ingestion job not found.")
	return IngestionJobOut.model_validate(job)
