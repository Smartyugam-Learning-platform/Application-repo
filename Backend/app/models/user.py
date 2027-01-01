"""User account model linked to the external Firebase identity."""

from datetime import datetime
from uuid import UUID, uuid4
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, Index, String, text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import Uuid

from app.db.base import Base, TimestampMixin

if TYPE_CHECKING:
	from app.models.ai_feedback import AIFeedback
	from app.models.conversation import Conversation
	from app.models.document import Document
	from app.models.syllabus import Syllabus
	from app.models.student_profile import StudentProfile


class User(TimestampMixin, Base):
	"""Application user identity and ownership root."""

	__tablename__ = "users"
	__table_args__ = (Index("ix_users_role_active", "role", "last_active_at"),)

	id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
	firebase_uid: Mapped[str] = mapped_column(String(128), unique=True, nullable=False)
	email: Mapped[str | None] = mapped_column(String(320), nullable=True)
	display_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
	role: Mapped[str] = mapped_column(
		String(20), nullable=False, default="student", server_default=text("'student'")
	)
	last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
	last_logout_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
	last_active_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

	syllabi: Mapped[list["Syllabus"]] = relationship(back_populates="owner")
	uploaded_documents: Mapped[list["Document"]] = relationship(back_populates="uploader")
	conversations: Mapped[list["Conversation"]] = relationship(back_populates="user")
	feedback: Mapped[list["AIFeedback"]] = relationship(back_populates="user")
	student_profile: Mapped["StudentProfile | None"] = relationship(
		back_populates="user", cascade="all, delete-orphan", uselist=False
	)
