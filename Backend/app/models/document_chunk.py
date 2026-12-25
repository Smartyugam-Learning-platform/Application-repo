"""Chunked document content with vector and full-text search columns."""

from uuid import UUID, uuid4
from typing import TYPE_CHECKING

from sqlalchemy import ForeignKey, Integer, Text, Uuid
from sqlalchemy.dialects.postgresql import TSVECTOR
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.config import get_settings
from app.db.base import Base
from app.db.types import VectorType

if TYPE_CHECKING:
	from app.models.citation import Citation
	from app.models.document import Document
	from app.models.document_page import DocumentPage


class DocumentChunk(Base):
	"""Searchable document chunk and its optional source page."""

	__tablename__ = "document_chunks"

	id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
	document_id: Mapped[UUID] = mapped_column(
		Uuid(as_uuid=True), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False
	)
	page_id: Mapped[UUID | None] = mapped_column(
		Uuid(as_uuid=True), ForeignKey("document_pages.id", ondelete="SET NULL"), nullable=True
	)
	chunk_index: Mapped[int] = mapped_column(Integer, nullable=False)
	content: Mapped[str] = mapped_column(Text, nullable=False)
	embedding: Mapped[list[float] | None] = mapped_column(
		VectorType(get_settings().embedding_dimensions), nullable=True
	)
	search_vector: Mapped[str | None] = mapped_column(TSVECTOR, nullable=True)

	document: Mapped["Document"] = relationship(back_populates="chunks")
	page: Mapped["DocumentPage | None"] = relationship(back_populates="chunks")
	citations: Mapped[list["Citation"]] = relationship(back_populates="chunk")
