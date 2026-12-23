from rest_framework.views import exception_handler


def api_exception_handler(exc, context):
    """DRF's handler, plus a machine-readable `code` next to `detail`."""
    response = exception_handler(exc, context)
    if response is not None and isinstance(response.data, dict) and "detail" in response.data:
        codes = exc.get_codes() if hasattr(exc, "get_codes") else None
        if isinstance(codes, str):
            if str(response.data["detail"]).startswith("CSRF Failed"):
                codes = "csrf_failed"
            response.data.setdefault("code", codes)
    return response
