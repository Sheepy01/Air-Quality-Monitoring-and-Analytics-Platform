"""
Sign-in, session and account administration API (mounted at /api/v1/auth/).

There is no self-registration: accounts are created by an administrator
(User management page) or with `manage.py create_platform_admin`.
"""
from django.contrib.auth import authenticate, get_user_model, login, logout, update_session_auth_hash
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .permissions import CanManageUsers, IsSignedIn
from .roles import Role
from .serializers import (
    PasswordChangeSerializer,
    PasswordResetSerializer,
    UserCreateSerializer,
    UserWriteSerializer,
    user_payload,
)
from .services import (
    active_admin_count,
    client_ip,
    generate_password,
    lockout_seconds,
    profile_for,
    prune_expired,
    record_attempt,
    session_payload,
)

User = get_user_model()

INVALID_CREDENTIALS = "Incorrect username or password, or the account is not active."


def error(message, code, status_code=status.HTTP_400_BAD_REQUEST, **extra):
    return Response({"detail": message, "code": code, **extra}, status=status_code)


def password_problems(password, user):
    try:
        validate_password(password, user)
    except DjangoValidationError as exc:
        return list(exc.messages)
    return []


# ---------------------------------------------------------------- session

@method_decorator([never_cache, ensure_csrf_cookie], name="dispatch")
class SessionView(APIView):
    """Who is signed in, with their role and permissions. Also issues the CSRF cookie."""

    permission_classes = [AllowAny]
    throttle_classes = []

    def get(self, request):
        if not request.user.is_authenticated:
            return Response({"authenticated": False})
        return Response({"authenticated": True, "user": session_payload(request.user)})


@method_decorator([never_cache, csrf_protect], name="dispatch")
class LoginView(APIView):
    permission_classes = [AllowAny]
    # CSRF is checked by csrf_protect above; a stale session must not block signing in
    authentication_classes = []
    # The database-backed lockout below replaces per-instance throttling
    throttle_classes = []

    def post(self, request):
        username = str(request.data.get("username") or "").strip()[:150]
        password = str(request.data.get("password") or "")
        if not username or not password:
            return error("Enter your username and password.", "missing_credentials")

        ip = client_ip(request)
        wait = lockout_seconds(username, ip)
        if wait:
            minutes = max(1, round(wait / 60))
            response = error(
                f"Too many failed sign-in attempts. Try again in {minutes} minute{'s' if minutes != 1 else ''}.",
                "locked",
                status.HTTP_429_TOO_MANY_REQUESTS,
                retry_after=wait,
            )
            response["Retry-After"] = str(wait)
            return response

        # Usernames are unique regardless of case, so sign-in ignores case too
        matches = list(User.objects.filter(username__iexact=username).values_list("username", flat=True)[:2])
        exact = matches[0] if len(matches) == 1 else username

        user = authenticate(request._request, username=exact, password=password)
        record_attempt(username, ip, success=user is not None)
        if user is None:
            return error(INVALID_CREDENTIALS, "invalid_credentials", status.HTTP_401_UNAUTHORIZED)

        login(request._request, user)  # new session key, new CSRF token, last_login updated
        prune_expired()
        return Response({"authenticated": True, "user": session_payload(user)})


@method_decorator(never_cache, name="dispatch")
class LogoutView(APIView):
    # Signing out of an already-expired session still succeeds
    permission_classes = [AllowAny]
    throttle_classes = []

    def post(self, request):
        logout(request._request)  # deletes the server-side session
        return Response(status=status.HTTP_204_NO_CONTENT)


@method_decorator(never_cache, name="dispatch")
class PasswordChangeView(APIView):
    """A signed-in user changes their own password (required after a temporary one)."""

    permission_classes = [IsSignedIn]

    def post(self, request):
        serializer = PasswordChangeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = request.user
        current = serializer.validated_data["current_password"]
        new = serializer.validated_data["new_password"]

        if not user.check_password(current):
            return Response({"current_password": ["Your current password is incorrect."]}, status=400)
        if new == current:
            return Response({"new_password": ["Choose a password different from the current one."]}, status=400)
        problems = password_problems(new, user)
        if problems:
            return Response({"new_password": problems}, status=400)

        user.set_password(new)
        user.save(update_fields=["password"])
        profile = profile_for(user)
        profile.must_change_password = False
        profile.password_changed_at = timezone.now()
        profile.save(update_fields=["must_change_password", "password_changed_at", "updated_at"])
        # Keep this session; every other session of this user ends
        update_session_auth_hash(request._request, user)
        return Response({"authenticated": True, "user": session_payload(user)})


# ---------------------------------------------------------------- administration

@method_decorator(never_cache, name="dispatch")
class UserListCreateView(APIView):
    permission_classes = [CanManageUsers]

    def get(self, request):
        users = User.objects.select_related("profile", "profile__created_by").order_by("username")
        return Response({"users": [user_payload(u, request.user) for u in users]})

    def post(self, request):
        serializer = UserCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        if User.objects.filter(username__iexact=data["username"]).exists():
            return Response({"username": ["An account with this username already exists."]}, status=400)

        user = User(username=data["username"], email=data.get("email", ""))
        password = data.get("password") or ""
        generated = not password
        if generated:
            password = generate_password()
        problems = password_problems(password, user)
        if problems:
            return Response({"password": problems}, status=400)

        with transaction.atomic():
            user.set_password(password)
            user.save()
            profile = profile_for(user)
            profile.role = data.get("role", Role.VIEWER)
            profile.full_name = data.get("full_name", "")
            profile.organisation = data.get("organisation", "")
            profile.can_export = data.get("can_export", False)
            profile.can_use_chatbot = data.get("can_use_chatbot", True)
            profile.must_change_password = True  # every assigned password is temporary
            profile.created_by = request.user
            profile.save()

        return Response(
            {"user": user_payload(user, request.user), "temporary_password": password if generated else None},
            status=status.HTTP_201_CREATED,
        )


@method_decorator(never_cache, name="dispatch")
class UserDetailView(APIView):
    permission_classes = [CanManageUsers]

    def get(self, request, pk):
        return Response({"user": user_payload(get_object_or_404(User, pk=pk), request.user)})

    def patch(self, request, pk):
        target = get_object_or_404(User, pk=pk)
        profile = profile_for(target)
        serializer = UserWriteSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        is_self = target.pk == request.user.pk

        new_role = data.get("role", profile.role)
        new_active = data.get("is_active", target.is_active)
        if is_self and new_role != profile.role:
            return error("You can't change your own role.", "self_role_change")
        if is_self and not new_active:
            return error("You can't deactivate your own account.", "self_deactivation")
        if profile.is_admin and target.is_active and (new_role != Role.ADMIN or not new_active):
            if active_admin_count(exclude_user_id=target.pk) == 0:
                return error("At least one active administrator is required.", "last_admin")
        if "username" in data and data["username"].lower() != target.username.lower():
            if User.objects.filter(username__iexact=data["username"]).exclude(pk=target.pk).exists():
                return Response({"username": ["An account with this username already exists."]}, status=400)

        with transaction.atomic():
            for field in ("username", "email", "is_active"):
                if field in data:
                    setattr(target, field, data[field])
            target.save()
            for field in ("role", "full_name", "organisation", "can_export", "can_use_chatbot"):
                if field in data:
                    setattr(profile, field, data[field])
            profile.save()

        target.refresh_from_db()
        return Response({"user": user_payload(target, request.user)})


@method_decorator(never_cache, name="dispatch")
class UserResetPasswordView(APIView):
    """Assign a temporary password; the user's existing sessions end and they
    must choose a new password at their next sign-in."""

    permission_classes = [CanManageUsers]

    def post(self, request, pk):
        target = get_object_or_404(User, pk=pk)
        if target.pk == request.user.pk:
            return error("Change your own password from the Account page.", "self_reset")
        serializer = PasswordResetSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        password = serializer.validated_data.get("password") or ""
        generated = not password
        if generated:
            password = generate_password()
        problems = password_problems(password, target)
        if problems:
            return Response({"password": problems}, status=400)

        with transaction.atomic():
            target.set_password(password)  # changes the session hash: other sessions end
            target.save(update_fields=["password"])
            profile = profile_for(target)
            profile.must_change_password = True
            profile.save(update_fields=["must_change_password", "updated_at"])

        return Response({"user": user_payload(target, request.user), "temporary_password": password if generated else None})
