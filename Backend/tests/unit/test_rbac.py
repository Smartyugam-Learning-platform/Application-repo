"""Unit tests for student/admin role permissions."""

from types import SimpleNamespace

import pytest

from app.core.exceptions import ForbiddenError
from app.core.rbac import is_admin, require_admin
from app.core.security import can_access_owned_resource, require_owned_resource


def test_admin_role_is_recognized() -> None:
    assert is_admin(SimpleNamespace(role="admin"))
    assert not is_admin(SimpleNamespace(role="student"))


def test_require_admin_rejects_student() -> None:
    with pytest.raises(ForbiddenError):
        require_admin(SimpleNamespace(role="student"))


def test_resource_owner_or_admin_can_access() -> None:
    owner_id = "owner-1"
    owner = SimpleNamespace(id=owner_id, role="student")
    admin = SimpleNamespace(id="admin-1", role="admin")
    stranger = SimpleNamespace(id="other", role="student")

    assert can_access_owned_resource(owner, owner_id)
    assert can_access_owned_resource(admin, owner_id)
    assert not can_access_owned_resource(stranger, owner_id)
    require_owned_resource(owner, owner_id)
