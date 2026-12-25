"""Unlocked student reward records."""

from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import DateTime, ForeignKey, String, Uuid, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class StudentReward(Base):
	"""A unique reward unlocked by a student."""

	__tablename__ = "student_rewards"
	__table_args__ = (UniqueConstraint("user_id", "reward_key", name="uq_student_reward_user_key"),)

	id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
	user_id: Mapped[UUID] = mapped_column(
		Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
	)
	reward_key: Mapped[str] = mapped_column(String(80), nullable=False)
	unlocked_at: Mapped[datetime] = mapped_column(
		DateTime(timezone=True), server_default=func.now(), nullable=False
	)

	user = relationship("User")