"""Add Class 9 student data. Lessons and questions stay in the content files."""

from alembic import op


revision = "0007_scholar_learning"
down_revision = "0006_lkg_to_5_explorers"
branch_labels = None
depends_on = None


def upgrade() -> None:
	"""Create the Class 9 student tables."""
	op.execute("ALTER TABLE student_profiles ADD COLUMN IF NOT EXISTS nickname VARCHAR(80)")
	op.execute("ALTER TABLE student_profiles ADD COLUMN IF NOT EXISTS school VARCHAR(120)")
	op.execute(
		"CREATE TABLE IF NOT EXISTS scholar_states ("
		"user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, "
		"last_chapter_key VARCHAR(40), "
		"reading JSONB NOT NULL DEFAULT '{}'::jsonb, "
		"streak_days INTEGER NOT NULL DEFAULT 0, "
		"last_study_date DATE, "
		"updated_at TIMESTAMPTZ NOT NULL DEFAULT now())"
	)
	op.execute(
		"CREATE TABLE IF NOT EXISTS scholar_completions ("
		"user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, "
		"chapter_key VARCHAR(40) NOT NULL, "
		"completed_at TIMESTAMPTZ NOT NULL DEFAULT now(), "
		"PRIMARY KEY (user_id, chapter_key))"
	)
	op.execute(
		"CREATE INDEX IF NOT EXISTS ix_scholar_completions_completed_at "
		"ON scholar_completions (completed_at)"
	)
	op.execute(
		"CREATE TABLE IF NOT EXISTS scholar_chapter_statuses ("
		"chapter_key VARCHAR(40) PRIMARY KEY, "
		"published BOOLEAN NOT NULL DEFAULT TRUE, "
		"reviewed BOOLEAN NOT NULL DEFAULT FALSE, "
		"reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL, "
		"reviewed_at TIMESTAMPTZ, "
		"updated_at TIMESTAMPTZ NOT NULL DEFAULT now())"
	)
	op.execute(
		"CREATE TABLE IF NOT EXISTS scholar_notes ("
		"id UUID PRIMARY KEY, "
		"user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, "
		"lesson_key VARCHAR(80) NOT NULL, "
		"content TEXT NOT NULL DEFAULT '', "
		"updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), "
		"CONSTRAINT uq_scholar_note_user_lesson UNIQUE (user_id, lesson_key))"
	)
	op.execute(
		"CREATE TABLE IF NOT EXISTS scholar_tasks ("
		"id UUID PRIMARY KEY, "
		"user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, "
		"title VARCHAR(200) NOT NULL, "
		"subject VARCHAR(120), "
		"due_date DATE NOT NULL, "
		"high_priority BOOLEAN NOT NULL DEFAULT FALSE, "
		"is_exam BOOLEAN NOT NULL DEFAULT FALSE, "
		"done_at TIMESTAMPTZ, "
		"created_at TIMESTAMPTZ NOT NULL DEFAULT now(), "
		"updated_at TIMESTAMPTZ NOT NULL DEFAULT now())"
	)
	op.execute(
		"CREATE INDEX IF NOT EXISTS ix_scholar_tasks_user_due ON scholar_tasks (user_id, due_date)"
	)
	op.execute(
		"CREATE TABLE IF NOT EXISTS scholar_exam_sessions ("
		"id UUID PRIMARY KEY, "
		"user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, "
		"grade_code VARCHAR(20) NOT NULL, "
		"kind VARCHAR(20) NOT NULL, "
		"title VARCHAR(255) NOT NULL, "
		"subject_name VARCHAR(255), "
		"chapter_key VARCHAR(40), "
		"status VARCHAR(20) NOT NULL DEFAULT 'active', "
		"question_ids JSONB NOT NULL, "
		"answers JSONB NOT NULL DEFAULT '{}'::jsonb, "
		"flagged JSONB NOT NULL DEFAULT '[]'::jsonb, "
		"results JSONB, "
		"score INTEGER, "
		"total INTEGER NOT NULL, "
		"started_at TIMESTAMPTZ NOT NULL DEFAULT now(), "
		"deadline TIMESTAMPTZ, "
		"submitted_at TIMESTAMPTZ, "
		"updated_at TIMESTAMPTZ NOT NULL DEFAULT now())"
	)
	op.execute(
		"CREATE INDEX IF NOT EXISTS ix_scholar_exam_sessions_user_started "
		"ON scholar_exam_sessions (user_id, started_at)"
	)
	op.execute(
		"CREATE UNIQUE INDEX IF NOT EXISTS uq_scholar_exam_sessions_active_timed "
		"ON scholar_exam_sessions (user_id) "
		"WHERE status = 'active' AND deadline IS NOT NULL"
	)


def downgrade() -> None:
	"""Drop the Class 9 student tables."""
	for table in (
		"scholar_exam_sessions",
		"scholar_tasks",
		"scholar_notes",
		"scholar_chapter_statuses",
		"scholar_completions",
		"scholar_states",
	):
		op.execute(f"DROP TABLE IF EXISTS {table}")
	op.execute("ALTER TABLE student_profiles DROP COLUMN IF EXISTS school")
	op.execute("ALTER TABLE student_profiles DROP COLUMN IF EXISTS nickname")
