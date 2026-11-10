"""Role-based permissions.

    permission_classes = [RoleAccess]
    read_roles = (Role.OWNER, Role.MANAGER, Role.STAFF)
    write_roles = (Role.OWNER, Role.MANAGER)

The owner always passes.
"""

from rest_framework.permissions import SAFE_METHODS, BasePermission

from apps.accounts.models import Role


class IsOwner(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.role == Role.OWNER)


class RoleAccess(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        if not (user and user.is_authenticated):
            return False
        if user.role == Role.OWNER:
            return True
        attr = "read_roles" if request.method in SAFE_METHODS else "write_roles"
        return user.role in getattr(view, attr, ())
