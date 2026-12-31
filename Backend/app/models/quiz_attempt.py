"""Persisted student quiz attempt and submitted answer payload."""

from datetime import datetime
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import DateTime, ForeignKey, Index, Integer, String, Uuid, func, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class QuizAttempt(Base):
	"""Student score and answer snapshot for a chapter or topic quiz."""

	__tablename__ = "quiz_attempts"
	__table_args__ = (
		Index(
			"uq_quiz_attempts_user_idempotency",
			"user_id",
			"idempotency_key",
			unique=True,
			postgresql_where=text("idempotency_key IS NOT NULL"),
		),
	)

	id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
	user_id: Mapped[UUID] = mapped_column(
		Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
	)
	chapter_id: Mapped[UUID] = mapped_column(
		Uuid(as_uuid=True), ForeignKey("chapters.id", ondelete="CASCADE"), nullable=False
	)
	topic_id: Mapped[UUID | None] = mapped_column(
		Uuid(as_uuid=True), ForeignKey("topics.id", ondelete="CASCADE"), nullable=True
	)
	score: Mapped[int] = mapped_column(Integer, nullable=False)
	total: Mapped[int] = mapped_column(Integer, nullable=False)
	answers: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False, default=dict)
	idempotency_key: Mapped[str | None] = mapped_column(String(128), nullable=True)
	created_at: Mapped[datetime] = mapped_column(
		DateTime(timezone=True), server_default=func.now(), nullable=False
	)

	user = relationship("User")
	chapter = relationship("Chapter")
	topic = relationship("Topic")