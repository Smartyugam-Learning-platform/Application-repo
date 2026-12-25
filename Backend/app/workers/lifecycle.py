"""Worker lifecycle hooks for startup recovery and graceful shutdown."""

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker


class WorkerLifecycle:
	"""Application lifecycle boundary for database-backed workers."""

	def __init__(self, session_factory: async_sessionmaker[AsyncSession]) -> None:
		self.session_factory = session_factory

	async def startup(self) -> None:
		"""Run persisted-job recovery before accepting worker tasks."""
		raise NotImplementedError

	async def shutdown(self) -> None:
		"""Stop worker activity and release lifecycle-managed resources."""
		raise NotImplementedError
