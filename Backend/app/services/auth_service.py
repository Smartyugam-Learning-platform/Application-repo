"""Synchronize verified Firebase identities with local user records."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User


async def sync_user(db: AsyncSession, claims: dict[str, object]) -> User:
	"""Upsert a user by Firebase UID without accepting a caller-supplied role."""
	uid_value = claims.get("uid") or claims.get("sub")
	if not uid_value:
		raise ValueError("Verified Firebase claims must contain a UID.")
	firebase_uid = str(uid_value)
	result = await db.execute(select(User).where(User.firebase_uid == firebase_uid))
	user = result.scalar_one_or_none()
	if user is None:
		user = User(firebase_uid=firebase_uid, role="student")
		db.add(user)
	user.email = str(claims["email"]) if claims.get("email") else None
	user.display_name = str(claims.get("name") or claims.get("display_name") or "") or None
	await db.commit()
	await db.refresh(user)
	return user
