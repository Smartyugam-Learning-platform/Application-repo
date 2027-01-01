"""Keep finished challenges and the pages read with the rest of a student's progress."""

from alembic import op


revision = "0009_scholar_experiments"
down_revision = "0008_admin_audit_and_analytics"
branch_labels = None
depends_on = None


def upgrade() -> None:
	"""Add the columns. Pages opened before this change count the last page of each chapter."""
	op.execute("ALTER TABLE scholar_states ADD COLUMN IF NOT EXISTS labs JSONB NOT NULL DEFAULT '{}'::jsonb")
	op.execute("ALTER TABLE scholar_states ADD COLUMN IF NOT EXISTS seen JSONB NOT NULL DEFAULT '{}'::jsonb")
	op.execute(
		"UPDATE scholar_states SET seen = COALESCE((SELECT jsonb_object_agg(key, jsonb_build_array(value)) "
		"FROM jsonb_each(reading)), '{}'::jsonb) WHERE seen = '{}'::jsonb"
	)


def downgrade() -> None:
	"""Remove the columns."""
	op.execute("ALTER TABLE scholar_states DROP COLUMN IF EXISTS labs")
	op.execute("ALTER TABLE scholar_states DROP COLUMN IF EXISTS seen")
