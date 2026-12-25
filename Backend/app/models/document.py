"""Uploaded document metadata and storage ownership model."""

from uuid import UUID, uuid4
from typing import TYPE_CHECKING

from sqlalchemy import ForeignKey, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin

if TYPE_CHECKING:
	from app.models.citation import Citation
	from app.models.document_chunk import DocumentChunk
	from app.models.document_page import DocumentPage
	from app.models.ingestion_job import IngestionJob
	from app.models.syllabus import Syllabus
	from app.models.user import User


class Document(TimestampMixin, Base):
	"""Stored document and links to its pages, chunks, and ingestion jobs."""

	__tablename__ = "documents"

	id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
	syllabus_id: Mapped[UUID] = mapped_column(
		Uuid(as_uuid=True), ForeignKey("syllabi.id", ondelete="CASCADE"), nullable=False
	)
	uploaded_by: Mapped[UUID | None] = mapped_column(
		Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
	)
	title: Mapped[str] = mapped_column(String(255), nullable=False)
	original_filename: Mapped[str] = mapped_column(String(512), nullable=False)
	storage_key: Mapped[str] = mapped_column(String(1024), unique=True, nullable=False)
	storage_url: Mapped[str | None] = mapped_column(String(2048), nullable=True)
	content_type: Mapped[str] = mapped_column(String(255), nullable=False)
	status: Mapped[str] = mapped_column(String(32), nullable=False, default="pending")

	syllabus: Mapped["Syllabus"] = relationship(back_populates="documents")
	uploader: Mapped["User | None"] = relationship(back_populates="uploaded_documents")
	pages: Mapped[list["DocumentPage"]] = relationship(back_populates="document")
	chunks: Mapped[list["DocumentChunk"]] = relationship(back_populates="document")
	ingestion_jobs: Mapped[list["IngestionJob"]] = relationship(back_populates="document")
	citations: Mapped[list["Citation"]] = relationship(back_populates="document")
