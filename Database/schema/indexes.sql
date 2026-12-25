-- PostgreSQL vector similarity and full-text search indexes.
CREATE INDEX IF NOT EXISTS ix_document_chunks_embedding_hnsw
	ON document_chunks USING hnsw (embedding vector_cosine_ops)
	WHERE embedding IS NOT NULL;

CREATE INDEX IF NOT EXISTS ix_document_chunks_search_vector_gin
	ON document_chunks USING gin (search_vector);

CREATE INDEX IF NOT EXISTS ix_document_pages_search_vector_gin
	ON document_pages USING gin (search_vector);

-- Composite indexes for common ownership, job scheduling, and conversation access paths.
CREATE INDEX IF NOT EXISTS ix_document_chunks_document_chunk
	ON document_chunks (document_id, chunk_index);

CREATE INDEX IF NOT EXISTS ix_ingestion_jobs_status_available
	ON ingestion_jobs (status, available_at);

CREATE INDEX IF NOT EXISTS ix_documents_syllabus_status
	ON documents (syllabus_id, status);

CREATE INDEX IF NOT EXISTS ix_chat_messages_conversation_created
	ON chat_messages (conversation_id, created_at);
