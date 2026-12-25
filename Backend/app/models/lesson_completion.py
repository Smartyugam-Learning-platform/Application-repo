"""Per-student chapter or topic completion record."""

from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import DateTime, ForeignKey, Index, Uuid, UniqueConstraint, func, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class LessonCompletion(Base):
	"""Completion state for one chapter, optionally scoped to a topic."""

	__tablename__ = "lesson_completions"
	__table_args__ = (
		UniqueConstraint("user_id", "chapter_id", "topic_id", name="uq_lesson_completion_user_chapter_topic"),
		Index(
			"uq_lesson_completion_chapter_only",
			"user_id",
			"chapter_id",
			unique=True,
			postgresql_where=text("topic_id IS NULL"),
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
	completed_at: Mapped[datetime] = mapped_column(
		DateTime(timezone=True), server_default=func.now(), nullable=False
	)

	user = relationship("User")
	chapter = relationship("Chapter")
	topic = relationship("Topic")