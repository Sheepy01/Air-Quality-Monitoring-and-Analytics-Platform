import ipaddress
import math
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.sessions.models import Session
from django.db.models import Max
from django.utils import timezone

from .models import AccountProfile, LoginAttempt
from .roles import Role

# Lockout policy (settings can override). The counts live in the database, so
# they hold across every serverless instance, unlike an in-memory throttle.
LOCKOUT_FAILURES = getattr(settings, "ACCOUNTS_LOCKOUT_FAILURES", 5)
LOCKOUT_IP_FAILURES = getattr(settings, "ACCOUNTS_LOCKOUT_IP_FAILURES", 20)
LOCKOUT_WINDOW = timedelta(minutes=getattr(settings, "ACCOUNTS_LOCKOUT_MINUTES", 15))
ATTEMPT_RETENTION = timedelta(days=90)

# No 0/O, 1/l/I: temporary passwords are read out or typed from a message
_ALPHABET = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def profile_for(user):
    """The user's profile; created on demand (superusers become administrators)."""
    try:
        return user.profile
    except AccountProfile.DoesNotExist:
        profile, _ = AccountProfile.objects.get_or_create(
            user=user, defaults={"role": Role.ADMIN if user.is_superuser else Role.VIEWER}
        )
        return profile


def generate_password():
    """Four groups of four from a 56-character alphabet (about 93 bits)."""
    return "-".join("".join(secrets.choice(_ALPHABET) for _ in range(4)) for _ in range(4))


def client_ip(request):
    """Client address as reported by Vercel's edge (which overwrites these headers)."""
    meta = request.META
    for candidate in (
        meta.get("HTTP_X_VERCEL_FORWARDED_FOR", ""),
        meta.get("HTTP_X_REAL_IP", ""),
        meta.get("HTTP_X_FORWARDED_FOR", "").split(",")[0],
        meta.get("REMOTE_ADDR", ""),
    ):
        candidate = candidate.strip()
        try:
            return str(ipaddress.ip_address(candidate))
        except ValueError:
            continue
    return None


def attempt_key(username):
    return (username or "").strip().lower()[:150]


def _failures_since_last_success(queryset):
    last_success = queryset.filter(success=True).aggregate(at=Max("created_at"))["at"]
    failures = queryset.filter(success=False)
    if last_success:
        failures = failures.filter(created_at__gt=last_success)
    return failures


def lockout_seconds(username, ip):
    """Seconds until sign-in may be tried again for this username or address; 0 if not locked."""
    now = timezone.now()
    recent = LoginAttempt.objects.filter(created_at__gte=now - LOCKOUT_WINDOW)
    waits = []
    for queryset, limit in (
        (_failures_since_last_success(recent.filter(username=attempt_key(username))), LOCKOUT_FAILURES),
        (recent.filter(ip_address=ip, success=False) if ip else None, LOCKOUT_IP_FAILURES),
    ):
        if queryset is None:
            continue
        times = list(queryset.order_by("-created_at").values_list("created_at", flat=True)[:limit])
        if len(times) >= limit:
            # Locked until the oldest of the last `limit` failures leaves the window
            waits.append((times[-1] + LOCKOUT_WINDOW - now).total_seconds())
    wait = max(waits, default=0)
    return max(1, math.ceil(wait)) if wait > 0 else 0


def record_attempt(username, ip, success):
    LoginAttempt.objects.create(username=attempt_key(username), ip_address=ip, success=success)


def prune_expired():
    """Housekeeping on successful sign-in (no cron on serverless)."""
    now = timezone.now()
    Session.objects.filter(expire_date__lt=now).delete()
    LoginAttempt.objects.filter(created_at__lt=now - ATTEMPT_RETENTION).delete()


def active_admin_count(exclude_user_id=None):
    qs = AccountProfile.objects.filter(role=Role.ADMIN, user__is_active=True)
    if exclude_user_id is not None:
        qs = qs.exclude(user_id=exclude_user_id)
    return qs.count()


def session_payload(user):
    """What the frontend may know about the signed-in user (no secrets, no other users)."""
    profile = profile_for(user)
    return {
        "id": user.id,
        "username": user.username,
        "full_name": profile.full_name,
        "organisation": profile.organisation,
        "email": user.email,
        "role": profile.role,
        "role_label": profile.get_role_display(),
        "permissions": profile.capabilities(),
        "must_change_password": profile.must_change_password,
        "last_login": user.last_login,
    }
