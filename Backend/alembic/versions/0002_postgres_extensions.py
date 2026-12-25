"""Enable PostgreSQL extensions used by application search and vector storage."""

from alembic import op


revision = "0002_postgres_extensions"
down_revision = "0001_initial_schema"
branch_labels = None
depends_on = None


def upgrade() -> None:
	"""Install required extensions if they are not already installed."""
	op.execute("CREATE EXTENSION IF NOT EXISTS vector")
	op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")
	op.execute("CREATE EXTENSION IF NOT EXISTS unaccent")


def downgrade() -> None:
	"""Leave shared PostgreSQL extensions installed during schema downgrade."""
	pass