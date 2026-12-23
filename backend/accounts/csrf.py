from django.http import JsonResponse
from django.views.csrf import csrf_failure as default_csrf_failure


def csrf_failure(request, reason=""):
    """JSON for the API (the frontend refreshes its token and retries once);
    Django's standard page everywhere else."""
    if request.path.startswith("/api/"):
        return JsonResponse(
            {"detail": "Your security token expired. Refresh the page and try again.", "code": "csrf_failed"},
            status=403,
        )
    return default_csrf_failure(request, reason=reason)
