"""Add login activity, AI usage logs, and admin audit logs."""

from alembic import op


revision = "0008_admin_audit_and_analytics"
down_revision = "0007_scholar_learning"
branch_labels = None
depends_on = None


def upgrade() -> None:
	"""Create the data the admin console reports on."""
	op.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ")
	op.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS last_logout_at TIMESTAMPTZ")
	op.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ")
	op.execute(
		"CREATE INDEX IF NOT EXISTS ix_users_role_active ON users (role, last_active_at)"
	)
	op.execute(
		"CREATE TABLE IF NOT EXISTS ai_usage_logs ("
		"id UUID PRIMARY KEY, "
		"user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, "
		"grade_code VARCHAR(20), "
		"endpoint VARCHAR(100) NOT NULL, "
		"chapter_key VARCHAR(40), "
		"status VARCHAR(20) NOT NULL, "
		"tokens_in INTEGER, "
		"tokens_out INTEGER, "
		"created_at TIMESTAMPTZ NOT NULL DEFAULT now())"
	)
	op.execute(
		"CREATE INDEX IF NOT EXISTS ix_ai_usage_logs_user_created "
		"ON ai_usage_logs (user_id, created_at)"
	)
	op.execute("CREATE INDEX IF NOT EXISTS ix_ai_usage_logs_created ON ai_usage_logs (created_at)")
	op.execute(
		"CREATE TABLE IF NOT EXISTS admin_audit_logs ("
		"id UUID PRIMARY KEY, "
		"admin_user_id UUID REFERENCES users(id) ON DELETE SET NULL, "
		"action VARCHAR(64) NOT NULL, "
		"target_type VARCHAR(40) NOT NULL, "
		"target_id VARCHAR(80), "
		"target_label VARCHAR(255), "
		"before_json JSONB, "
		"after_json JSONB, "
		"created_at TIMESTAMPTZ NOT NULL DEFAULT now())"
	)
	op.execute(
		"CREATE INDEX IF NOT EXISTS ix_admin_audit_logs_created ON admin_audit_logs (created_at)"
	)
	op.execute(
		"CREATE INDEX IF NOT EXISTS ix_admin_audit_logs_action ON admin_audit_logs (action)"
	)


def downgrade() -> None:
	"""Remove admin reporting tables and columns."""
	op.execute("DROP TABLE IF EXISTS admin_audit_logs")
	op.execute("DROP TABLE IF EXISTS ai_usage_logs")
	op.execute("DROP INDEX IF EXISTS ix_users_role_active")
	for column in ("last_active_at", "last_logout_at", "last_login_at"):
		op.execute(f"ALTER TABLE users DROP COLUMN IF EXISTS {column}")
