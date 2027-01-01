"""Authentication synchronization and user profile schemas."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class UserProfile(BaseModel):
	"""Safe public profile fields for the authenticated account."""

	model_config = ConfigDict(from_attributes=True)

	id: UUID
	firebase_uid: str
	email: str | None
	display_name: str | None = None
	role: str
	created_at: datetime


class AuthSyncResponse(BaseModel):
	"""Response returned after syncing a verified Firebase identity."""

	user: UserProfile
