"""Add student profiles, class catalog mapping, learning progress, quizzes, and rewards."""

from alembic import op


revision = "0005_student_learning_progress"
down_revision = "0004_syllabus_hierarchy"
branch_labels = None
depends_on = None


def upgrade() -> None:
	"""Create the non-AI student learning data layer."""
	op.execute("ALTER TABLE syllabi ADD COLUMN IF NOT EXISTS class_code VARCHAR(20)")
	op.execute("CREATE INDEX IF NOT EXISTS ix_syllabi_class_code ON syllabi (class_code)")
	op.execute(
		"CREATE TABLE IF NOT EXISTS student_profiles ("
		"user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, "
		"grade_code VARCHAR(20), board VARCHAR(100), language VARCHAR(32), "
		"updated_at TIMESTAMPTZ NOT NULL DEFAULT now())"
	)
	op.execute(
		"CREATE TABLE IF NOT EXISTS lesson_completions ("
		"id UUID PRIMARY KEY, "
		"user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, "
		"chapter_id UUID NOT NULL REFERENCES chapters(id) ON DELETE CASCADE, "
		"topic_id UUID REFERENCES topics(id) ON DELETE CASCADE, "
		"completed_at TIMESTAMPTZ NOT NULL DEFAULT now(), "
		"CONSTRAINT uq_lesson_completion_user_chapter_topic UNIQUE (user_id, chapter_id, topic_id))"
	)
	op.execute(
		"CREATE UNIQUE INDEX IF NOT EXISTS uq_lesson_completion_chapter_only "
		"ON lesson_completions (user_id, chapter_id) WHERE topic_id IS NULL"
	)
	op.execute(
		"CREATE INDEX IF NOT EXISTS ix_lesson_completions_user "
		"ON lesson_completions (user_id, completed_at DESC)"
	)
	op.execute(
		"CREATE TABLE IF NOT EXISTS quiz_attempts ("
		"id UUID PRIMARY KEY, "
		"user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, "
		"chapter_id UUID NOT NULL REFERENCES chapters(id) ON DELETE CASCADE, "
		"topic_id UUID REFERENCES topics(id) ON DELETE CASCADE, "
		"score INTEGER NOT NULL CHECK (score >= 0), "
		"total INTEGER NOT NULL CHECK (total >= 0 AND score <= total), "
		"answers JSONB NOT NULL DEFAULT '{}'::jsonb, "
		"created_at TIMESTAMPTZ NOT NULL DEFAULT now())"
	)
	op.execute(
		"CREATE INDEX IF NOT EXISTS ix_quiz_attempts_user_created "
		"ON quiz_attempts (user_id, created_at DESC)"
	)
	op.execute(
		"CREATE TABLE IF NOT EXISTS student_rewards ("
		"id UUID PRIMARY KEY, "
		"user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, "
		"reward_key VARCHAR(80) NOT NULL, "
		"unlocked_at TIMESTAMPTZ NOT NULL DEFAULT now(), "
		"CONSTRAINT uq_student_reward_user_key UNIQUE (user_id, reward_key))"
	)
	op.execute(
		"CREATE INDEX IF NOT EXISTS ix_student_rewards_user "
		"ON student_rewards (user_id, unlocked_at DESC)"
	)


def downgrade() -> None:
	"""Drop learning-progress tables and class catalog metadata."""
	op.execute("DROP TABLE IF EXISTS student_rewards")
	op.execute("DROP TABLE IF EXISTS quiz_attempts")
	op.execute("DROP TABLE IF EXISTS lesson_completions")
	op.execute("DROP TABLE IF EXISTS student_profiles")
	op.execute("DROP INDEX IF EXISTS ix_syllabi_class_code")
	op.execute("ALTER TABLE syllabi DROP COLUMN IF EXISTS class_code")