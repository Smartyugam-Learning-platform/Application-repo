"""Add student/admin role to users."""

from alembic import op


revision = "0003_add_user_role"
down_revision = "0002_postgres_extensions"
branch_labels = None
depends_on = None


def upgrade() -> None:
	"""Add a non-null student role where the initial schema does not already have it."""
	op.execute(
		"ALTER TABLE users ADD COLUMN IF NOT EXISTS role "
		"VARCHAR(20) NOT NULL DEFAULT 'student'"
	)


def downgrade() -> None:
	"""Remove the role column when present."""
	op.execute("ALTER TABLE users DROP COLUMN IF EXISTS role")