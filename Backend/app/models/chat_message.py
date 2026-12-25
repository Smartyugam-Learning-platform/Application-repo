"""Persisted user and assistant messages within a conversation."""

from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID, uuid4

from sqlalchemy import DateTime, ForeignKey, String, Text, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
	from app.models.ai_feedback import AIFeedback
	from app.models.citation import Citation
	from app.models.conversation import Conversation


class ChatMessage(Base):
	"""Conversation message and its citations and feedback."""

	__tablename__ = "chat_messages"

	id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
	conversation_id: Mapped[UUID] = mapped_column(
		Uuid(as_uuid=True), ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False
	)
	role: Mapped[str] = mapped_column(String(32), nullable=False)
	content: Mapped[str] = mapped_column(Text, nullable=False)
	created_at: Mapped[datetime] = mapped_column(
		DateTime(timezone=True), server_default=func.now(), nullable=False
	)

	conversation: Mapped["Conversation"] = relationship(back_populates="messages")
	citations: Mapped[list["Citation"]] = relationship(back_populates="chat_message")
	feedback: Mapped[list["AIFeedback"]] = relationship(back_populates="chat_message")
