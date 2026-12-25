"""Extracted document page text and PostgreSQL full-text search column."""

from uuid import UUID, uuid4
from typing import TYPE_CHECKING

from sqlalchemy import ForeignKey, Integer, Text, Uuid
from sqlalchemy.dialects.postgresql import TSVECTOR
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
	from app.models.document import Document
	from app.models.document_chunk import DocumentChunk


class DocumentPage(Base):
	"""Text and page number for a page extracted from a document."""

	__tablename__ = "document_pages"

	id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
	document_id: Mapped[UUID] = mapped_column(
		Uuid(as_uuid=True), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False
	)
	page_number: Mapped[int] = mapped_column(Integer, nullable=False)
	content: Mapped[str] = mapped_column(Text, nullable=False)
	search_vector: Mapped[str | None] = mapped_column(TSVECTOR, nullable=True)

	document: Mapped["Document"] = relationship(back_populates="pages")
	chunks: Mapped[list["DocumentChunk"]] = relationship(back_populates="page")
