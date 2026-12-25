"""Database and Firebase-authenticated user dependencies."""

from collections.abc import AsyncIterator

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.core.rbac import is_admin
from app.db.session import get_session_factory
from app.integrations.firebase import verify_id_token
from app.models.user import User

_bearer = HTTPBearer(auto_error=False)


async def get_db() -> AsyncIterator[AsyncSession]:
	"""Yield an async database session."""
	async with get_session_factory()() as session:
		yield session


async def get_firebase_claims(
	credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
) -> dict[str, object]:
	"""Verify a Firebase Bearer token and return decoded, trusted claims."""
	if credentials is None or credentials.scheme.lower() != "bearer":
		raise UnauthorizedError()
	try:
		claims = verify_id_token(credentials.credentials)
	except Exception as exc:
		raise UnauthorizedError("The authentication token is invalid or expired.") from exc
	if not isinstance(claims, dict) or not (claims.get("uid") or claims.get("sub")):
		raise UnauthorizedError("The authentication token is invalid or expired.")
	return claims


async def get_current_user(
	claims: dict[str, object] = Depends(get_firebase_claims),
	db: AsyncSession = Depends(get_db),
) -> User:
	"""Resolve a verified Firebase identity to its database user record."""
	firebase_uid = claims.get("uid") or claims.get("sub")
	result = await db.execute(select(User).where(User.firebase_uid == str(firebase_uid)))
	user = result.scalar_one_or_none()
	if user is None:
		raise UnauthorizedError("The account has not been synchronized.")
	return user


async def require_admin(user: User = Depends(get_current_user)) -> User:
	"""Require the database-backed current user to have the admin role."""
	if not is_admin(user):
		raise ForbiddenError()
	return user
