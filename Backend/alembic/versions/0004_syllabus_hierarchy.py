"""Add publication state, Cloudinary URL, and nested syllabus curriculum tables."""

from alembic import op


revision = "0004_syllabus_hierarchy"
down_revision = "0003_add_user_role"
branch_labels = None
depends_on = None


def upgrade() -> None:
	"""Create missing non-AI syllabus hierarchy fields and tables."""
	op.execute(
		"ALTER TABLE syllabi ADD COLUMN IF NOT EXISTS published "
		"BOOLEAN NOT NULL DEFAULT FALSE"
	)
	op.execute("ALTER TABLE documents ADD COLUMN IF NOT EXISTS storage_url VARCHAR(2048)")
	op.execute(
		"CREATE TABLE IF NOT EXISTS subjects ("
		"id UUID PRIMARY KEY, "
		"syllabus_id UUID NOT NULL REFERENCES syllabi(id) ON DELETE CASCADE, "
		"name VARCHAR(255) NOT NULL, position INTEGER NOT NULL DEFAULT 0)"
	)
	op.execute(
		"CREATE TABLE IF NOT EXISTS chapters ("
		"id UUID PRIMARY KEY, "
		"subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE, "
		"title VARCHAR(255) NOT NULL, position INTEGER NOT NULL DEFAULT 0)"
	)
	op.execute(
		"CREATE TABLE IF NOT EXISTS topics ("
		"id UUID PRIMARY KEY, "
		"chapter_id UUID NOT NULL REFERENCES chapters(id) ON DELETE CASCADE, "
		"title VARCHAR(255) NOT NULL, position INTEGER NOT NULL DEFAULT 0)"
	)


def downgrade() -> None:
	"""Drop curriculum tables and added metadata columns if they exist."""
	op.execute("DROP TABLE IF EXISTS topics")
	op.execute("DROP TABLE IF EXISTS chapters")
	op.execute("DROP TABLE IF EXISTS subjects")
	op.execute("ALTER TABLE documents DROP COLUMN IF EXISTS storage_url")
	op.execute("ALTER TABLE syllabi DROP COLUMN IF EXISTS published")