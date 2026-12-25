"""Role-based access helpers for student and administrator accounts."""

from typing import Literal

from app.core.exceptions import ForbiddenError

Role = Literal["student", "admin"]
ALLOWED_ROLES: frozenset[str] = frozenset({"student", "admin"})


def is_admin(user: object) -> bool:
	"""Return whether a database-backed user has the admin role."""
	return getattr(user, "role", None) == "admin"


def require_admin(user: object) -> object:
	"""Return an admin user or raise a sanitized forbidden error."""
	if not is_admin(user):
		raise ForbiddenError()
	return user
