from urllib.parse import quote

from django.contrib import admin
from django.shortcuts import redirect
from django.urls import include, path


def admin_login(request):
    """Django admin signs in through the platform's sign-in page, so every
    sign-in shares one lockout policy and audit trail. The session it creates
    is the same one the admin site uses."""
    next_url = request.GET.get("next", "/admin/")
    if not next_url.startswith("/admin/"):
        next_url = "/admin/"
    return redirect(f"/login?next={quote(next_url)}")


urlpatterns = [
    path("admin/login/", admin_login),
    path("admin/", admin.site.urls),
    path("api/v1/auth/", include("accounts.urls")),
    path("api/v1/", include("air.urls")),
]
