"""Persisted Little Explorers (LKG-Class 5) story, experiment, and castle state."""

from datetime import datetime
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Uuid, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class ExplorersState(Base):
	"""Per-student story progress, visual experiments, and castle placements for LKG-5."""

	__tablename__ = "explorers_states"
	__table_args__ = (
		UniqueConstraint(
			"user_id",
			"grade_code",
			"board",
			name="uq_explorers_state_user_grade_board",
		),
	)

	id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
	user_id: Mapped[UUID] = mapped_column(
		Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
	)
	grade_code: Mapped[str] = mapped_column(String(20), nullable=False)
	board: Mapped[str] = mapped_column(String(100), nullable=False, default="CBSE")
	story_progress: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False, default=dict)
	completed_experiments: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
	castle_placed: Mapped[list[int]] = mapped_column(JSONB, nullable=False, default=list)
	castle_colour: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
	castle_garden: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
	revision: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
	updated_at: Mapped[datetime] = mapped_column(
		DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
	)

	user = relationship("User")
