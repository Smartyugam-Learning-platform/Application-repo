"""Async SQLAlchemy engine and session lifecycle helpers."""

from collections.abc import AsyncIterator
from functools import lru_cache

from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine

from app.config import get_settings


@lru_cache(maxsize=1)
def get_engine() -> AsyncEngine:
	"""Create and cache the async engine using the configured Neon URL."""
	database_url = get_settings().database_url
	if not database_url:
		raise RuntimeError("DATABASE_URL must be configured before database access.")
	return create_async_engine(database_url, pool_pre_ping=True)


@lru_cache(maxsize=1)
def get_session_factory() -> async_sessionmaker[AsyncSession]:
	"""Return the cached async session factory."""
	return async_sessionmaker(get_engine(), expire_on_commit=False)


async def get_db_session() -> AsyncIterator[AsyncSession]:
	"""Yield a database session for application dependency injection."""
	async with get_session_factory()() as session:
		yield session


async def dispose_engine() -> None:
	"""Dispose the engine and clear cached database resources."""
	if get_engine.cache_info().currsize:
		await get_engine().dispose()
	get_session_factory.cache_clear()
	get_engine.cache_clear()
