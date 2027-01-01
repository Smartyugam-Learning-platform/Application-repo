"""Synchronize verified Firebase identities with local user records."""

import asyncio
import logging
from datetime import datetime, timezone
from time import time

from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import DomainError, ForbiddenError, UnauthorizedError
from app.core.rbac import is_admin
from app.integrations import firebase
from app.models.user import User

logger = logging.getLogger(__name__)
# A student signs in again just before deleting the account, so an open computer is not enough.
RECENT_SIGN_IN_SECONDS = 5 * 60


async def sync_user(db: AsyncSession, claims: dict[str, object]) -> User:
	"""Upsert a user by Firebase UID without accepting a caller-supplied role."""
	uid_value = claims.get("uid") or claims.get("sub")
	if not uid_value:
		raise ValueError("Verified Firebase claims must contain a UID.")
	firebase_uid = str(uid_value)
	result = await db.execute(select(User).where(User.firebase_uid == firebase_uid))
	user = result.scalar_one_or_none()
	if user is None:
		await _refuse_deleted_account(firebase_uid)
		user = User(firebase_uid=firebase_uid, role="student")
		db.add(user)
	user.email = str(claims["email"]) if claims.get("email") else None
	user.display_name = str(claims.get("name") or claims.get("display_name") or "") or None
	signed_in = claims.get("auth_time")
	if isinstance(signed_in, (int, float)) and signed_in > 0:
		user.last_login_at = datetime.fromtimestamp(signed_in, tz=timezone.utc)
	try:
		await db.commit()
	except IntegrityError:
		# Another request created this account at the same moment. Use that row.
		await db.rollback()
		result = await db.execute(select(User).where(User.firebase_uid == firebase_uid))
		user = result.scalar_one_or_none()
		if user is None:
			raise
	await db.refresh(user)
	return user


async def _refuse_deleted_account(firebase_uid: str) -> None:
	"""A token works for up to an hour after its account is deleted. Do not save that account again."""
	try:
		exists = await asyncio.to_thread(firebase.account_exists, firebase_uid)
	except Exception as exc:
		logger.warning("Could not look up a new account in Firebase: %s", type(exc).__name__)
		return
	if not exists:
		raise UnauthorizedError("This account no longer exists.")


async def delete_account(db: AsyncSession, user: User, claims: dict[str, object]) -> None:
	"""Delete a student's sign-in and everything saved for the student. This cannot be undone."""
	if is_admin(user):
		raise ForbiddenError("An admin account cannot be deleted here.")
	signed_in = claims.get("auth_time")
	if not isinstance(signed_in, (int, float)) or time() - signed_in > RECENT_SIGN_IN_SECONDS:
		raise DomainError(
			"Confirm that it is you, then try again.", code="recent_sign_in_needed", status_code=403
		)
	firebase_uid = user.firebase_uid
	# The database deletes the student's rows in every other table together with this one.
	await db.execute(delete(User).where(User.id == user.id))
	try:
		await asyncio.to_thread(firebase.delete_account, firebase_uid)
	except Exception as exc:
		await db.rollback()
		logger.error("Firebase did not delete an account: %s", type(exc).__name__)
		raise DomainError(
			"Your account could not be deleted, and nothing was removed. Please try again later.",
			code="delete_failed",
			status_code=503,
		) from exc
	await db.commit()


async def record_logout(db: AsyncSession, user: User) -> None:
	"""Store when the user signed out. Closing the browser tab does not reach this."""
	user.last_logout_at = datetime.now(timezone.utc)
	await db.commit()
