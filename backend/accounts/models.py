from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import models

from .roles import ADMIN_SITE, EXPORT_DATA, MANAGE_USERS, USE_CHATBOT, VIEW_ANALYTICS, Role


class AccountProfile(models.Model):
    """Platform role and per-user permissions. One per user, created automatically."""

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile")
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.VIEWER)
    full_name = models.CharField(max_length=150, blank=True)
    organisation = models.CharField(max_length=150, blank=True)
    can_export = models.BooleanField(
        default=False, help_text="Ministry Viewers only: allow CSV downloads of the filtered daily records."
    )
    can_use_chatbot = models.BooleanField(
        default=True, help_text="Ministry Viewers only: allow questions to AirBot."
    )
    must_change_password = models.BooleanField(
        default=False, help_text="Set after an administrator assigns a temporary password."
    )
    password_changed_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "account profile"

    def __str__(self):
        return f"{self.user.username} ({self.get_role_display()})"

    @property
    def is_admin(self):
        return self.role == Role.ADMIN

    def capabilities(self):
        admin = self.is_admin
        return {
            VIEW_ANALYTICS: True,
            EXPORT_DATA: admin or self.can_export,
            USE_CHATBOT: admin or self.can_use_chatbot,
            MANAGE_USERS: admin,
            ADMIN_SITE: admin,
        }

    def has(self, capability):
        return self.capabilities().get(capability, False)

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        self.sync_user_flags()

    def sync_user_flags(self):
        """Django's own staff/superuser flags always follow the platform role."""
        admin = self.is_admin
        if self.user.is_staff != admin or self.user.is_superuser != admin:
            get_user_model().objects.filter(pk=self.user_id).update(is_staff=admin, is_superuser=admin)
            self.user.is_staff = self.user.is_superuser = admin


class LoginAttempt(models.Model):
    """Sign-in audit trail; failed attempts drive the lockout in services.py."""

    username = models.CharField(max_length=150)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    success = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["username", "created_at"]),
            models.Index(fields=["ip_address", "created_at"]),
            models.Index(fields=["created_at"]),
        ]

    def __str__(self):
        return f"{self.username} {'ok' if self.success else 'failed'} {self.created_at:%Y-%m-%d %H:%M}"
