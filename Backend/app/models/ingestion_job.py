"""Database-backed ingestion job state, retry scheduling, and recovery metadata."""

from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID, uuid4

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, Uuid, func, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin

if TYPE_CHECKING:
	from app.models.document import Document


class IngestionJob(TimestampMixin, Base):
	"""Durable job record used to resume and retry ingestion work."""

	__tablename__ = "ingestion_jobs"

	id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
	document_id: Mapped[UUID] = mapped_column(
		Uuid(as_uuid=True), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False
	)
	status: Mapped[str] = mapped_column(
		String(32), nullable=False, default="queued", server_default=text("'queued'")
	)
	attempt_count: Mapped[int] = mapped_column(
		Integer, nullable=False, default=0, server_default=text("0")
	)
	max_attempts: Mapped[int] = mapped_column(
		Integer, nullable=False, default=5, server_default=text("5")
	)
	available_at: Mapped[datetime] = mapped_column(
		DateTime(timezone=True), server_default=func.now(), nullable=False
	)
	locked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
	last_error: Mapped[str | None] = mapped_column(Text, nullable=True)

	document: Mapped["Document"] = relationship(back_populates="ingestion_jobs")
