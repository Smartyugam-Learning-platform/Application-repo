"""Citation records linking chat responses to source document chunks."""

from uuid import UUID, uuid4
from typing import TYPE_CHECKING

from sqlalchemy import ForeignKey, Integer, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
	from app.models.chat_message import ChatMessage
	from app.models.document import Document
	from app.models.document_chunk import DocumentChunk


class Citation(Base):
	"""Source citation attached to a chat message."""

	__tablename__ = "citations"

	id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
	chat_message_id: Mapped[UUID] = mapped_column(
		Uuid(as_uuid=True), ForeignKey("chat_messages.id", ondelete="CASCADE"), nullable=False
	)
	document_id: Mapped[UUID] = mapped_column(
		Uuid(as_uuid=True), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False
	)
	chunk_id: Mapped[UUID | None] = mapped_column(
		Uuid(as_uuid=True), ForeignKey("document_chunks.id", ondelete="SET NULL"), nullable=True
	)
	page_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
	quote: Mapped[str | None] = mapped_column(Text, nullable=True)
	rank: Mapped[int | None] = mapped_column(Integer, nullable=True)

	chat_message: Mapped["ChatMessage"] = relationship(back_populates="citations")
	document: Mapped["Document"] = relationship(back_populates="citations")
	chunk: Mapped["DocumentChunk | None"] = relationship(back_populates="citations")
