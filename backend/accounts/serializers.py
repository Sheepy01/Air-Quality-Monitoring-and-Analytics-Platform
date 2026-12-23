from rest_framework import serializers

from .roles import Role
from .services import profile_for

USERNAME_PATTERN = r"^[A-Za-z0-9_.@+-]{3,150}$"


class UserWriteSerializer(serializers.Serializer):
    """Fields an administrator may set. Anything else in the request (is_staff,
    is_superuser, permissions...) is not declared here and is ignored."""

    username = serializers.RegexField(
        USERNAME_PATTERN,
        max_length=150,
        required=False,
        error_messages={"invalid": "Use 3–150 characters: letters, digits and . _ @ + -"},
    )
    full_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    organisation = serializers.CharField(max_length=150, required=False, allow_blank=True)
    email = serializers.EmailField(required=False, allow_blank=True)
    role = serializers.ChoiceField(choices=Role.choices, required=False)
    can_export = serializers.BooleanField(required=False)
    can_use_chatbot = serializers.BooleanField(required=False)
    is_active = serializers.BooleanField(required=False)


class UserCreateSerializer(UserWriteSerializer):
    username = serializers.RegexField(
        USERNAME_PATTERN,
        max_length=150,
        error_messages={"invalid": "Use 3–150 characters: letters, digits and . _ @ + -"},
    )
    # Blank: the server generates a strong temporary password and returns it once
    password = serializers.CharField(required=False, allow_blank=True, trim_whitespace=False, write_only=True)


class PasswordResetSerializer(serializers.Serializer):
    password = serializers.CharField(required=False, allow_blank=True, trim_whitespace=False, write_only=True)


class PasswordChangeSerializer(serializers.Serializer):
    current_password = serializers.CharField(trim_whitespace=False)
    new_password = serializers.CharField(trim_whitespace=False)


def user_payload(user, viewer):
    """One row of the administrator's user list."""
    profile = profile_for(user)
    return {
        "id": user.id,
        "username": user.username,
        "full_name": profile.full_name,
        "organisation": profile.organisation,
        "email": user.email,
        "role": profile.role,
        "role_label": profile.get_role_display(),
        "is_active": user.is_active,
        "can_export": profile.can_export,
        "can_use_chatbot": profile.can_use_chatbot,
        "permissions": profile.capabilities(),
        "must_change_password": profile.must_change_password,
        "password_changed_at": profile.password_changed_at,
        "date_joined": user.date_joined,
        "last_login": user.last_login,
        "created_by": profile.created_by.username if profile.created_by_id else None,
        "is_self": user.pk == viewer.pk,
    }
