"""PDF validation, Cloudinary upload, and document/job persistence."""

import asyncio
from io import BytesIO
from uuid import UUID, uuid4

from fastapi import UploadFile
from pypdf import PdfReader
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.core.exceptions import NotFoundError
from app.core.security import can_access_owned_resource
from app.integrations import cloudinary
from app.models.document import Document
from app.models.ingestion_job import IngestionJob
from app.models.syllabus import Syllabus

PDF_MAGIC = b"%PDF-"


def validate_pdf(
	filename: str,
	content: bytes,
	*,
	max_upload_mb: int | None = None,
	max_pdf_pages: int | None = None,
) -> None:
	"""Validate PDF format, encryption, size, and page count before upload."""
	from app.core.exceptions import DomainError

	settings = get_settings()
	limit_mb = max_upload_mb if max_upload_mb is not None else settings.max_upload_mb
	page_limit = max_pdf_pages if max_pdf_pages is not None else settings.max_pdf_pages
	if not filename.lower().endswith(".pdf") or not content.startswith(PDF_MAGIC):
		raise DomainError("A valid PDF file is required.", code="invalid_pdf", status_code=400)
	if len(content) > limit_mb * 1024 * 1024:
		raise DomainError(
			f"The PDF exceeds the {limit_mb} MB upload limit.", code="file_too_large", status_code=413
		)
	try:
		reader = PdfReader(BytesIO(content), strict=True)
		if reader.is_encrypted:
			raise DomainError("Encrypted PDF files are not accepted.", code="invalid_pdf", status_code=400)
		page_count = len(reader.pages)
	except DomainError:
		raise
	except Exception as exc:
		raise DomainError("The PDF is corrupt or cannot be read.", code="invalid_pdf", status_code=400) from exc
	if page_count > page_limit:
		raise DomainError(
			f"The PDF exceeds the {page_limit} page limit.",
			code="too_many_pdf_pages",
			status_code=422,
		)


async def upload_document(
	db: AsyncSession,
	*,
	user: object,
	syllabus_id: UUID,
	file: UploadFile,
) -> tuple[Document, IngestionJob]:
	"""Validate and upload a PDF, persist metadata and a pending job."""
	syllabus = await db.get(Syllabus, syllabus_id)
	if syllabus is None:
		raise NotFoundError("Syllabus not found.")
	if not can_access_owned_resource(user, syllabus.owner_id):
		from app.core.exceptions import ForbiddenError
		raise ForbiddenError()
	content = await file.read(get_settings().max_upload_mb * 1024 * 1024 + 1)
	validate_pdf(file.filename or "", content)
	public_id = f"{syllabus_id}/{uuid4()}"
	upload_result = await asyncio.to_thread(
		cloudinary.upload_pdf, BytesIO(content), public_id=public_id
	)
	storage_key = str(upload_result.get("public_id") or public_id)
	storage_url = upload_result.get("secure_url")
	if not storage_url:
		from app.core.exceptions import DomainError
		raise DomainError("Document storage could not be completed.", code="storage_error", status_code=502)
	document = Document(
		syllabus_id=syllabus_id,
		uploaded_by=getattr(user, "id", None),
		title=file.filename.rsplit(".", 1)[0] if file.filename else "Document",
		original_filename=file.filename or "document.pdf",
		storage_key=storage_key,
		storage_url=str(storage_url),
		content_type="application/pdf",
		status="pending",
	)
	job = IngestionJob(document=document, status="pending")
	db.add_all([document, job])
	await db.commit()
	await db.refresh(document)
	await db.refresh(job)
	return document, job


async def get_document(db: AsyncSession, document_id: UUID) -> Document:
	document = await db.get(Document, document_id)
	if document is None:
		raise NotFoundError("Document not found.")
	return document


async def list_documents(db: AsyncSession, *, user: object, admin: bool) -> list[Document]:
	statement = select(Document).join(Syllabus, Document.syllabus_id == Syllabus.id)
	if not admin:
		statement = statement.where(
			(Syllabus.published.is_(True)) | (Document.uploaded_by == getattr(user, "id", None))
		)
	result = await db.execute(statement.order_by(Document.created_at.desc()))
	return list(result.scalars().all())


def user_can_access_document(user: object, document: Document, syllabus: Syllabus, *, admin: bool) -> bool:
	"""Apply admin, owner, or published-syllabus visibility to a document."""
	return admin or syllabus.published or can_access_owned_resource(user, document.uploaded_by)


async def delete_document(db: AsyncSession, document_id: UUID) -> None:
	"""Delete stored PDF and database record."""
	document = await get_document(db, document_id)
	await asyncio.to_thread(cloudinary.delete_pdf, document.storage_key)
	await db.delete(document)
	await db.commit()
