"""Student learning preferences and grade profile."""

from datetime import datetime
from uuid import UUID

from sqlalchemy import DateTime, ForeignKey, String, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class StudentProfile(Base):
	"""One-to-one learning profile associated with a verified user."""

	__tablename__ = "student_profiles"

	user_id: Mapped[UUID] = mapped_column(
		Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
	)
	grade_code: Mapped[str | None] = mapped_column(String(20), nullable=True)
	board: Mapped[str | None] = mapped_column(String(100), nullable=True)
	language: Mapped[str | None] = mapped_column(String(32), nullable=True)
	nickname: Mapped[str | None] = mapped_column(String(80), nullable=True)
	school: Mapped[str | None] = mapped_column(String(120), nullable=True)
	updated_at: Mapped[datetime] = mapped_column(
		DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
	)

	user = relationship("User", back_populates="student_profile")
