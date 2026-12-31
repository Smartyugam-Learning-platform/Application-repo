"""Syllabus model owned by an application user."""

from uuid import UUID, uuid4
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, ForeignKey, Index, String, Uuid, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin

if TYPE_CHECKING:
	from app.models.document import Document
	from app.models.subject import Subject
	from app.models.user import User


class Syllabus(TimestampMixin, Base):
	"""Course syllabus metadata and its associated documents."""

	__tablename__ = "syllabi"
	__table_args__ = (
		Index("ix_syllabi_class_code", "class_code"),
		Index("ix_syllabi_board", "board"),
	)

	id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
	owner_id: Mapped[UUID] = mapped_column(
		Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
	)
	title: Mapped[str] = mapped_column(String(255), nullable=False)
	course_code: Mapped[str | None] = mapped_column(String(100), nullable=True)
	class_code: Mapped[str | None] = mapped_column(String(20), nullable=True)
	board: Mapped[str | None] = mapped_column(String(100), nullable=True)
	published: Mapped[bool] = mapped_column(
		Boolean, nullable=False, default=False, server_default=text("false")
	)

	owner: Mapped["User"] = relationship(back_populates="syllabi")
	documents: Mapped[list["Document"]] = relationship(back_populates="syllabus")
	subjects: Mapped[list["Subject"]] = relationship(
		back_populates="syllabus", cascade="all, delete-orphan", order_by="Subject.position"
	)
