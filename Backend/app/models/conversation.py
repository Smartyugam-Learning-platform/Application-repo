"""User conversation model and chat message relationship."""

from uuid import UUID, uuid4
from typing import TYPE_CHECKING

from sqlalchemy import ForeignKey, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin

if TYPE_CHECKING:
	from app.models.chat_message import ChatMessage
	from app.models.user import User


class Conversation(TimestampMixin, Base):
	"""Conversation owned by a user."""

	__tablename__ = "conversations"

	id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
	user_id: Mapped[UUID] = mapped_column(
		Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
	)
	title: Mapped[str | None] = mapped_column(String(255), nullable=True)

	user: Mapped["User"] = relationship(back_populates="conversations")
	messages: Mapped[list["ChatMessage"]] = relationship(back_populates="conversation")
