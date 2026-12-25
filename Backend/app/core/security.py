"""Non-AI resource permission helpers."""

from app.core.exceptions import ForbiddenError
from app.core.rbac import is_admin


def can_access_owned_resource(user: object, owner_id: object) -> bool:
	"""Return whether the user owns a resource or is an administrator."""
	return is_admin(user) or getattr(user, "id", None) == owner_id


def require_owned_resource(user: object, owner_id: object) -> None:
	"""Raise a sanitized permission error if the user cannot access the owner-scoped resource."""
	if not can_access_owned_resource(user, owner_id):
		raise ForbiddenError()
