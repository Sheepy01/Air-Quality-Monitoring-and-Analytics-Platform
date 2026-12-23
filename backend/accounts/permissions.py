"""
Server-side authorization. Every API view names one of these classes (the
project default is CanViewAnalytics, so a view that forgets is still closed to
anonymous callers). Outcomes:

    not signed in, expired or deactivated   401 not_authenticated
    temporary password not yet replaced     403 password_change_required
    signed in, capability missing           403 permission_denied
"""
from rest_framework.permissions import BasePermission

from .roles import ADMIN_SITE, DENIED_MESSAGES, EXPORT_DATA, MANAGE_USERS, USE_CHATBOT, VIEW_ANALYTICS
from .services import profile_for


class Capability(BasePermission):
    capability = None
    # Endpoints a user must still reach while their password change is pending
    allow_pending_password = False

    def has_permission(self, request, view):
        user = request.user
        if not (user and user.is_authenticated and user.is_active):
            return False  # DRF turns this into 401 for an unauthenticated request
        profile = profile_for(user)
        if profile.must_change_password and not self.allow_pending_password:
            self.message = "Set a new password to continue."
            self.code = "password_change_required"
            return False
        if self.capability and not profile.has(self.capability):
            self.message = DENIED_MESSAGES[self.capability]
            self.code = "permission_denied"
            return False
        return True


class IsSignedIn(Capability):
    """Any active account, including one that must change its password."""

    allow_pending_password = True


class CanViewAnalytics(Capability):
    capability = VIEW_ANALYTICS


class CanExportData(Capability):
    capability = EXPORT_DATA


class CanUseChatbot(Capability):
    capability = USE_CHATBOT


class CanManageUsers(Capability):
    capability = MANAGE_USERS


class CanUseAdminSite(Capability):
    capability = ADMIN_SITE
