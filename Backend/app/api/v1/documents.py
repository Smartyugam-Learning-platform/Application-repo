"""PDF upload and authorized document/page routes."""

from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, Response, UploadFile, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_current_user, get_db, require_admin
from app.core.exceptions import ForbiddenError, NotFoundError
from app.models.document import Document
from app.models.document_page import DocumentPage
from app.models.syllabus import Syllabus
from app.models.user import User
from app.schemas.document import DocumentOut, UploadResponse
from app.schemas.page import PageOut
from app.services import document_service
from app.services.ingestion_service import process_ingestion_job

router = APIRouter(prefix="/documents", tags=["documents"])


@router.post("/upload", response_model=UploadResponse, status_code=status.HTTP_202_ACCEPTED)
async def upload_document(
	background_tasks: BackgroundTasks,
	syllabus_id: UUID = Form(...),
	file: UploadFile = File(...),
	admin: User = Depends(require_admin),
	db: AsyncSession = Depends(get_db),
) -> UploadResponse:
	document, job = await document_service.upload_document(
		db, user=admin, syllabus_id=syllabus_id, file=file
	)
	background_tasks.add_task(process_ingestion_job, job.id)
	return UploadResponse(
		document=DocumentOut.model_validate(document),
		job_id=job.id,
	)


@router.get("", response_model=list[DocumentOut])
async def list_documents(
	user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> list[DocumentOut]:
	items = await document_service.list_documents(db, user=user, admin=user.role == "admin")
	return [DocumentOut.model_validate(item) for item in items]


async def _authorized_document(
	db: AsyncSession, document_id: UUID, user: User
) -> Document:
	result = await db.execute(
		select(Document, Syllabus)
		.join(Syllabus, Document.syllabus_id == Syllabus.id)
		.where(Document.id == document_id)
	)
	row = result.one_or_none()
	if row is None:
		raise NotFoundError("Document not found.")
	document, syllabus = row
	if not document_service.user_can_access_document(
		user, document, syllabus, admin=user.role == "admin"
	):
		raise NotFoundError("Document not found.")
	return document


@router.get("/{document_id}", response_model=DocumentOut)
async def get_document(
	document_id: UUID,
	user: User = Depends(get_current_user),
	db: AsyncSession = Depends(get_db),
) -> Document:
	return await _authorized_document(db, document_id, user)


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_document(
	document_id: UUID,
	admin: User = Depends(require_admin),
	db: AsyncSession = Depends(get_db),
) -> Response:
	await document_service.delete_document(db, document_id)
	return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{document_id}/pages", response_model=list[PageOut])
async def list_document_pages(
	document_id: UUID,
	user: User = Depends(get_current_user),
	db: AsyncSession = Depends(get_db),
) -> list[PageOut]:
	document = await _authorized_document(db, document_id, user)
	if user.role != "admin" and document.uploaded_by != user.id:
		result = await db.execute(
			select(Syllabus.published).where(Syllabus.id == document.syllabus_id)
		)
		if not result.scalar_one_or_none():
			raise ForbiddenError()
	result = await db.execute(
		select(DocumentPage)
		.where(DocumentPage.document_id == document_id)
		.order_by(DocumentPage.page_number)
	)
	return [PageOut.model_validate(page) for page in result.scalars().all()]
