"""User feedback associated with an AI chat message."""

from uuid import UUID, uuid4
from typing import TYPE_CHECKING

from sqlalchemy import ForeignKey, Integer, String, Text, Uuid, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin

if TYPE_CHECKING:
	from app.models.chat_message import ChatMessage
	from app.models.user import User


class AIFeedback(TimestampMixin, Base):
	"""Feedback supplied by a user for a chat message."""

	__tablename__ = "ai_feedback"
	__table_args__ = (UniqueConstraint("user_id", "chat_message_id"),)

	id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
	user_id: Mapped[UUID] = mapped_column(
		Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
	)
	chat_message_id: Mapped[UUID] = mapped_column(
		Uuid(as_uuid=True), ForeignKey("chat_messages.id", ondelete="CASCADE"), nullable=False
	)
	rating: Mapped[int | None] = mapped_column(Integer, nullable=True)
	category: Mapped[str | None] = mapped_column(String(64), nullable=True)
	comment: Mapped[str | None] = mapped_column(Text, nullable=True)

	user: Mapped["User"] = relationship(back_populates="feedback")
	chat_message: Mapped["ChatMessage"] = relationship(back_populates="feedback")
