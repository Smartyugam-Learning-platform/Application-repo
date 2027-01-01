"""Private chapter notes written by a Class 9 student."""

from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import DateTime, ForeignKey, String, Text, UniqueConstraint, Uuid, func, text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class ScholarNote(Base):
    """One note per student and lesson. Never exposed through admin endpoints."""

    __tablename__ = "scholar_notes"
    __table_args__ = (
        UniqueConstraint("user_id", "lesson_key", name="uq_scholar_note_user_lesson"),
    )

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    lesson_key: Mapped[str] = mapped_column(String(80), nullable=False)
    content: Mapped[str] = mapped_column(
        Text, nullable=False, default="", server_default=text("''")
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )
