"""Extract PDF page text and update durable ingestion/document status."""

import asyncio
from io import BytesIO
from urllib.request import urlopen
from uuid import UUID

from pypdf import PdfReader
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.session import get_session_factory
from app.models.document_page import DocumentPage
from app.models.ingestion_job import IngestionJob


async def extract_pdf_pages(pdf_bytes: bytes) -> list[str]:
	"""Extract text for each PDF page without creating chunks or embeddings."""
	reader = await asyncio.to_thread(PdfReader, BytesIO(pdf_bytes))
	return await asyncio.to_thread(lambda: [(page.extract_text() or "") for page in reader.pages])


async def process_ingestion_job(job_id: UUID) -> None:
	"""Download an uploaded PDF, persist page text, and complete or fail its job."""
	async with get_session_factory()() as db:
		await _process_with_session(db, job_id)


async def _process_with_session(db: AsyncSession, job_id: UUID) -> None:
	result = await db.execute(
		select(IngestionJob)
		.where(IngestionJob.id == job_id)
		.options(selectinload(IngestionJob.document))
	)
	job = result.scalar_one_or_none()
	if job is None:
		return
	document = job.document
	document_id = document.id
	job.status = "processing"
	document.status = "processing"
	job.attempt_count += 1
	await db.commit()
	try:
		if not document.storage_url:
			raise ValueError("Stored document URL is unavailable.")
		pdf_bytes = await asyncio.to_thread(_download_pdf, document.storage_url)
		page_texts = await extract_pdf_pages(pdf_bytes)
		await db.execute(delete(DocumentPage).where(DocumentPage.document_id == document_id))
		for page_number, content in enumerate(page_texts, start=1):
			db.add(DocumentPage(document_id=document_id, page_number=page_number, content=content))
		job.status = "completed"
		job.last_error = None
		document.status = "completed"
		await db.commit()
	except Exception:
		await db.rollback()
		job = await db.get(IngestionJob, job_id)
		if job is not None:
			job.status = "failed"
			job.last_error = "PDF page extraction failed."
			document = await db.get(type(document), document_id)
			if document is not None:
				document.status = "failed"
			await db.commit()


def _download_pdf(url: str) -> bytes:
	with urlopen(url, timeout=30) as response:
		return response.read()
