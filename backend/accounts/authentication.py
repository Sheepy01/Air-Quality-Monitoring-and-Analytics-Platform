from rest_framework import authentication


class SessionAuthentication(authentication.SessionAuthentication):
    """
    Django's server-side session (httpOnly cookie) with DRF's CSRF enforcement
    for unsafe methods.

    DRF answers 403 for a missing session unless the scheme names a
    WWW-Authenticate challenge; naming one makes "not signed in / session
    expired" a 401, kept distinct from "signed in but not permitted" (403).
    Inactive users never authenticate (Django's backend drops them), so a
    deactivated account loses access on its next request.
    """

    def authenticate_header(self, request):
        return 'Session realm="Bihar Air Quality"'
