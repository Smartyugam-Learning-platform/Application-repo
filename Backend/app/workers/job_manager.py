"""Database-backed durable job state and retry/backoff management boundary."""

from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.ingestion_job import IngestionJob


class JobManager:
	"""Interface for persisting, claiming, and retrying ingestion jobs."""

	def __init__(self, session: AsyncSession) -> None:
		self.session = session

	async def enqueue(self, document_id: UUID) -> IngestionJob:
		"""Persist a durable job for a document."""
		raise NotImplementedError

	async def claim_ready(self, limit: int = 1) -> list[IngestionJob]:
		"""Claim jobs whose persisted availability time has arrived."""
		raise NotImplementedError

	async def schedule_retry(self, job_id: UUID, error: str) -> None:
		"""Persist attempt state and a retry/backoff availability time."""
		raise NotImplementedError
