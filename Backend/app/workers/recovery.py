"""Startup recovery interface for interrupted database-backed ingestion jobs."""

from sqlalchemy.ext.asyncio import AsyncSession


async def recover_interrupted_jobs(session: AsyncSession) -> int:
	"""Recover stale in-progress jobs using their persisted retry state."""
	raise NotImplementedError
