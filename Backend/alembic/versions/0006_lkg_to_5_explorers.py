"""Add syllabus board, quiz idempotency key, and LKG-5 explorers activity state."""

from alembic import op


revision = "0006_lkg_to_5_explorers"
down_revision = "0005_student_learning_progress"
branch_labels = None
depends_on = None


def upgrade() -> None:
	"""Extend syllabi/quiz_attempts and create explorers_states for LKG-5."""
	op.execute("ALTER TABLE syllabi ADD COLUMN IF NOT EXISTS board VARCHAR(100)")
	op.execute("CREATE INDEX IF NOT EXISTS ix_syllabi_board ON syllabi (board)")
	op.execute(
		"ALTER TABLE quiz_attempts ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(128)"
	)
	op.execute(
		"CREATE UNIQUE INDEX IF NOT EXISTS uq_quiz_attempts_user_idempotency "
		"ON quiz_attempts (user_id, idempotency_key) WHERE idempotency_key IS NOT NULL"
	)
	op.execute(
		"CREATE TABLE IF NOT EXISTS explorers_states ("
		"id UUID PRIMARY KEY, "
		"user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, "
		"grade_code VARCHAR(20) NOT NULL, "
		"board VARCHAR(100) NOT NULL DEFAULT 'CBSE', "
		"story_progress JSONB NOT NULL DEFAULT '{}'::jsonb, "
		"completed_experiments JSONB NOT NULL DEFAULT '[]'::jsonb, "
		"castle_placed JSONB NOT NULL DEFAULT '[]'::jsonb, "
		"castle_colour INTEGER NOT NULL DEFAULT 0, "
		"castle_garden BOOLEAN NOT NULL DEFAULT FALSE, "
		"revision INTEGER NOT NULL DEFAULT 1, "
		"updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), "
		"CONSTRAINT uq_explorers_state_user_grade_board UNIQUE (user_id, grade_code, board))"
	)
	op.execute(
		"CREATE INDEX IF NOT EXISTS ix_explorers_states_user "
		"ON explorers_states (user_id)"
	)


def downgrade() -> None:
	"""Revert LKG-5 explorers state table and added syllabus/quiz columns."""
	op.execute("DROP TABLE IF EXISTS explorers_states")
	op.execute("DROP INDEX IF EXISTS uq_quiz_attempts_user_idempotency")
	op.execute("ALTER TABLE quiz_attempts DROP COLUMN IF EXISTS idempotency_key")
	op.execute("DROP INDEX IF EXISTS ix_syllabi_board")
	op.execute("ALTER TABLE syllabi DROP COLUMN IF EXISTS board")
