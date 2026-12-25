"""Create the initial PostgreSQL schema, pgvector extension, and search indexes."""

from alembic import op

from app.models import User


revision = "0001_initial_schema"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
	"""Create all initial model tables and PostgreSQL search indexes."""
	op.execute("CREATE EXTENSION IF NOT EXISTS vector")
	User.metadata.create_all(bind=op.get_bind())
	op.execute(
		"CREATE INDEX IF NOT EXISTS ix_document_chunks_embedding_hnsw "
		"ON document_chunks USING hnsw (embedding vector_cosine_ops) "
		"WHERE embedding IS NOT NULL"
	)
	op.execute(
		"CREATE INDEX IF NOT EXISTS ix_document_chunks_search_vector_gin "
		"ON document_chunks USING gin (search_vector)"
	)
	op.execute(
		"CREATE INDEX IF NOT EXISTS ix_document_pages_search_vector_gin "
		"ON document_pages USING gin (search_vector)"
	)
	op.execute(
		"CREATE INDEX IF NOT EXISTS ix_document_chunks_document_chunk "
		"ON document_chunks (document_id, chunk_index)"
	)
	op.execute(
		"CREATE INDEX IF NOT EXISTS ix_ingestion_jobs_status_available "
		"ON ingestion_jobs (status, available_at)"
	)
	op.execute(
		"CREATE INDEX IF NOT EXISTS ix_documents_syllabus_status "
		"ON documents (syllabus_id, status)"
	)
	op.execute(
		"CREATE INDEX IF NOT EXISTS ix_chat_messages_conversation_created "
		"ON chat_messages (conversation_id, created_at)"
	)


def downgrade() -> None:
	"""Drop the initial model tables while retaining the shared pgvector extension."""
	User.metadata.drop_all(bind=op.get_bind())
