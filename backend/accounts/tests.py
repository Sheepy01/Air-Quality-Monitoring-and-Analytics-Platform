"""
Security tests for role-based access control.

Every request goes through the real sign-in endpoint with CSRF enforcement on,
so sessions and tokens behave as they do in the browser.
"""
import os
import tempfile
from datetime import date, timedelta
from unittest import mock

from django.contrib.auth import get_user_model
from django.contrib.sessions.models import Session
from django.core.cache import cache
from django.core.management import CommandError, call_command
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from air.aqi_utils import calculate_aqi_from_values
from air.models import AirQualityData, Country, District, ExportLog, State, Station

from .models import AccountProfile, LoginAttempt
from .roles import Role

User = get_user_model()
PASSWORD = "Correct-Horse-Battery-42"

ANALYTICS = ["meta", "overview", "trend", "stations", "heatmaps", "distribution", "correlation", "insights"]
LEGACY = [
    "dashboard/", "district-comparison/", "yearly-trend/", "monthly-trend/", "aqi-summary/",
    "dashboard-overview/", "district-dashboard/", "filters/", "pollution-days/",
]


def make_user(username, role=Role.VIEWER, password=PASSWORD, **profile_fields):
    user = User.objects.create_user(username=username, password=password)
    profile = user.profile
    profile.role = role
    for key, value in profile_fields.items():
        setattr(profile, key, value)
    profile.save()
    user.refresh_from_db()
    return user


def csrf_client():
    client = APIClient(enforce_csrf_checks=True)
    client.get("/api/v1/auth/me/")  # issues the CSRF cookie
    return client


def sign_in(username, password=PASSWORD, client=None, **extra):
    client = client or csrf_client()
    token = client.cookies["csrftoken"].value
    response = client.post(
        "/api/v1/auth/login/", {"username": username, "password": password}, format="json",
        HTTP_X_CSRFTOKEN=token, **extra,
    )
    if response.status_code == 200:
        # the token rotates at sign-in; send the new one from now on
        client.credentials(HTTP_X_CSRFTOKEN=client.cookies["csrftoken"].value)
    return client, response


class DataMixin:
    @classmethod
    def setUpTestData(cls):
        india = Country.objects.create(name="India")
        bihar = State.objects.create(name="Bihar", country=india)
        patna = District.objects.create(name="Patna", state=bihar, latitude=25.6, longitude=85.1)
        cls.station = Station.objects.create(name="Muradpur, Patna - BSPCB", district=patna)
        rows = []
        for i in range(60):
            day = date(2023, 1, 1) + timedelta(days=i)
            values = dict(pm25=120.0, pm10=240.0, no2=20.0, so2=8.0)
            aqi, category, color, dominant = calculate_aqi_from_values(**values)
            rows.append(AirQualityData(
                station=cls.station, date=day, year=day.year, month=day.month, day=day.day,
                aqi=aqi, aqi_category=category, aqi_color=color, dominant_pollutant=dominant, **values,
            ))
        AirQualityData.objects.bulk_create(rows)

    def setUp(self):
        cache.clear()  # analytics results are cached per URL across tests
        self.admin = make_user("chief_admin", Role.ADMIN)
        self.viewer = make_user("moefcc_viewer", Role.VIEWER, full_name="Ministry Official", organisation="MoEFCC")


# ---------------------------------------------------------------- 1–7: the permission matrix

class PermissionMatrixTests(DataMixin, TestCase):
    def test_anonymous_requests_get_401_on_every_protected_endpoint(self):
        client = APIClient()
        urls = [f"/api/v1/analytics/{name}/" for name in ANALYTICS + ["export"]]
        urls += [f"/api/v1/{path}" for path in LEGACY] + ["/api/v1/auth/users/"]
        for url in urls:
            response = client.get(url)
            self.assertEqual(response.status_code, 401, url)
            self.assertEqual(response.json()["code"], "not_authenticated", url)
            self.assertIn("WWW-Authenticate", response, url)
        self.assertEqual(client.post("/api/v1/chat/", {"message": "hello"}, format="json").status_code, 401)

    def test_public_endpoints_stay_open_and_reveal_no_accounts(self):
        client = APIClient()
        summary = client.get("/api/v1/public/summary/")
        self.assertEqual(summary.status_code, 200)
        self.assertEqual(set(summary.json()), {"coverage", "overview", "extremes", "insights"})
        self.assertIn("public", summary["Cache-Control"])
        self.assertNotIn(self.admin.username, summary.content.decode())
        me = client.get("/api/v1/auth/me/")
        self.assertEqual(me.json(), {"authenticated": False})

    def test_1_administrator_reaches_every_feature(self):
        client, _ = sign_in(self.admin.username)
        for name in ANALYTICS:
            self.assertEqual(client.get(f"/api/v1/analytics/{name}/").status_code, 200, name)
        self.assertEqual(client.get("/api/v1/analytics/export/").status_code, 200)
        self.assertEqual(client.get("/api/v1/auth/users/").status_code, 200)
        self.assertEqual(client.post("/api/v1/chat/", {"message": "hello"}, format="json").status_code, 200)
        self.assertEqual(client.get("/admin/").status_code, 200)  # Django admin: datasets
        permissions = client.get("/api/v1/auth/me/").json()["user"]["permissions"]
        self.assertTrue(all(permissions.values()))

    def test_2_viewer_reaches_the_analytical_modules(self):
        client, response = sign_in(self.viewer.username)
        self.assertEqual(response.json()["user"]["role_label"], "Ministry Viewer")
        for name in ANALYTICS:
            response = client.get(f"/api/v1/analytics/{name}/")
            self.assertEqual(response.status_code, 200, name)
            self.assertEqual(response["Cache-Control"], "private, no-store")
        self.assertEqual(client.get("/api/v1/filters/").status_code, 200)
        self.assertEqual(client.post("/api/v1/chat/", {"message": "hello"}, format="json").status_code, 200)

    def test_3_viewer_cannot_open_administration(self):
        client, _ = sign_in(self.viewer.username)
        response = client.get("/api/v1/auth/users/")
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.json()["code"], "permission_denied")
        admin_page = client.get("/admin/")
        self.assertEqual(admin_page.status_code, 302)
        self.assertIn("/admin/login/", admin_page["Location"])
        self.assertEqual(client.get("/admin/air/station/").status_code, 302)

    def test_4_viewer_cannot_create_or_modify_users(self):
        client, _ = sign_in(self.viewer.username)
        before = User.objects.count()
        self.assertEqual(client.post("/api/v1/auth/users/", {"username": "intruder"}, format="json").status_code, 403)
        self.assertEqual(client.patch(f"/api/v1/auth/users/{self.admin.pk}/", {"is_active": False}, format="json").status_code, 403)
        self.assertEqual(client.post(f"/api/v1/auth/users/{self.admin.pk}/reset-password/", {}, format="json").status_code, 403)
        self.assertEqual(User.objects.count(), before)
        self.admin.refresh_from_db()
        self.assertTrue(self.admin.is_active)

    def test_5_viewer_cannot_upload_or_modify_data(self):
        client, _ = sign_in(self.viewer.username)
        rows, stations = AirQualityData.objects.count(), Station.objects.count()
        for name in ANALYTICS + ["export"]:
            url = f"/api/v1/analytics/{name}/"
            for method in (client.post, client.put, client.patch, client.delete):
                self.assertIn(method(url, {"aqi": 1}, format="json").status_code, (403, 405), (url, method))
        # Django admin (dataset management) is closed to viewers
        response = client.post("/admin/air/station/add/", {"name": "Fake station", "district": self.station.district_id})
        self.assertEqual(response.status_code, 302)
        self.assertEqual((AirQualityData.objects.count(), Station.objects.count()), (rows, stations))

    def test_6_export_is_off_by_default_and_follows_the_administrator_toggle(self):
        viewer_client, _ = sign_in(self.viewer.username)
        denied = viewer_client.get("/api/v1/analytics/export/")
        self.assertEqual(denied.status_code, 403)
        self.assertEqual(ExportLog.objects.count(), 0)

        admin_client, _ = sign_in(self.admin.username)
        url = f"/api/v1/auth/users/{self.viewer.pk}/"
        self.assertEqual(admin_client.patch(url, {"can_export": True}, format="json").status_code, 200)
        allowed = viewer_client.get("/api/v1/analytics/export/")  # same session, no re-login
        self.assertEqual(allowed.status_code, 200)
        self.assertTrue(allowed.content.decode("utf-8-sig").startswith("date,state,district,station"))
        self.assertEqual(ExportLog.objects.get().user, self.viewer)

        admin_client.patch(url, {"can_export": False}, format="json")
        self.assertEqual(viewer_client.get("/api/v1/analytics/export/").status_code, 403)

    def test_7_chatbot_follows_the_administrator_toggle(self):
        viewer_client, _ = sign_in(self.viewer.username)
        admin_client, _ = sign_in(self.admin.username)
        admin_client.patch(f"/api/v1/auth/users/{self.viewer.pk}/", {"can_use_chatbot": False}, format="json")
        response = viewer_client.post("/api/v1/chat/", {"message": "hello"}, format="json")
        self.assertEqual(response.status_code, 403)
        self.assertEqual(viewer_client.get("/api/v1/auth/me/").json()["user"]["permissions"]["use_chatbot"], False)


# ---------------------------------------------------------------- 8, 9, 12: sessions

class SessionTests(DataMixin, TestCase):
    def test_8_expired_session_is_rejected(self):
        client, _ = sign_in(self.viewer.username)
        Session.objects.update(expire_date=timezone.now() - timedelta(seconds=1))
        response = client.get("/api/v1/analytics/overview/")
        self.assertEqual(response.status_code, 401)
        self.assertEqual(client.get("/api/v1/auth/me/").json(), {"authenticated": False})

    def test_9_deactivated_account_cannot_sign_in(self):
        self.viewer.is_active = False
        self.viewer.save()
        _, response = sign_in(self.viewer.username)
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.json()["code"], "invalid_credentials")

    def test_9b_deactivation_ends_an_open_session(self):
        viewer_client, _ = sign_in(self.viewer.username)
        admin_client, _ = sign_in(self.admin.username)
        admin_client.patch(f"/api/v1/auth/users/{self.viewer.pk}/", {"is_active": False}, format="json")
        self.assertEqual(viewer_client.get("/api/v1/analytics/overview/").status_code, 401)

    def test_12_logout_invalidates_the_session_server_side(self):
        client, _ = sign_in(self.viewer.username)
        stolen = client.cookies["sessionid"].value
        self.assertEqual(client.post("/api/v1/auth/logout/").status_code, 204)
        self.assertFalse(Session.objects.filter(session_key=stolen).exists())
        replay = APIClient()
        replay.cookies["sessionid"] = stolen
        self.assertEqual(replay.get("/api/v1/analytics/overview/").status_code, 401)

    def test_session_cookie_is_httponly_and_same_site(self):
        _, response = sign_in(self.viewer.username)
        cookie = response.cookies["sessionid"]
        self.assertTrue(cookie["httponly"])
        self.assertEqual(cookie["samesite"], "Lax")
        self.assertNotIn("pbkdf2", response.content.decode())
        self.assertNotIn("password", response.json()["user"])

    def test_sign_in_needs_a_csrf_token(self):
        client = csrf_client()
        response = client.post("/api/v1/auth/login/", {"username": self.viewer.username, "password": PASSWORD}, format="json")
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.json()["code"], "csrf_failed")

    def test_signed_in_writes_need_a_csrf_token(self):
        client, _ = sign_in(self.admin.username)
        client.credentials()  # drop the X-CSRFToken header
        response = client.post("/api/v1/auth/users/", {"username": "csrf_victim"}, format="json")
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.json()["code"], "csrf_failed")
        self.assertFalse(User.objects.filter(username="csrf_victim").exists())

    def test_admin_password_reset_ends_sessions_and_forces_a_new_password(self):
        viewer_client, _ = sign_in(self.viewer.username)
        admin_client, _ = sign_in(self.admin.username)
        reset = admin_client.post(f"/api/v1/auth/users/{self.viewer.pk}/reset-password/", {}, format="json")
        temporary = reset.json()["temporary_password"]
        self.assertEqual(viewer_client.get("/api/v1/analytics/overview/").status_code, 401)

        client, response = sign_in(self.viewer.username, temporary)
        self.assertTrue(response.json()["user"]["must_change_password"])
        blocked = client.get("/api/v1/analytics/overview/")
        self.assertEqual(blocked.status_code, 403)
        self.assertEqual(blocked.json()["code"], "password_change_required")

        new = "A-much-better-passphrase-7"
        changed = client.post("/api/v1/auth/password/", {"current_password": temporary, "new_password": new}, format="json")
        self.assertEqual(changed.status_code, 200)
        self.assertEqual(client.get("/api/v1/analytics/overview/").status_code, 200)

    def test_password_change_keeps_this_session_and_ends_others(self):
        first, _ = sign_in(self.viewer.username)
        second, _ = sign_in(self.viewer.username)
        weak = first.post("/api/v1/auth/password/", {"current_password": PASSWORD, "new_password": "short"}, format="json")
        self.assertEqual(weak.status_code, 400)
        wrong = first.post("/api/v1/auth/password/", {"current_password": "nope", "new_password": "A-new-passphrase-99"}, format="json")
        self.assertEqual(wrong.status_code, 400)
        ok = first.post("/api/v1/auth/password/", {"current_password": PASSWORD, "new_password": "A-new-passphrase-99"}, format="json")
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(first.get("/api/v1/analytics/overview/").status_code, 200)
        self.assertEqual(second.get("/api/v1/analytics/overview/").status_code, 401)


# ---------------------------------------------------------------- brute force

class BruteForceTests(DataMixin, TestCase):
    def fail(self, username, ip="203.0.113.7"):
        return sign_in(username, "wrong-password", REMOTE_ADDR=ip)[1]

    def test_account_locks_after_five_failures_even_with_the_right_password(self):
        for _ in range(5):
            self.assertEqual(self.fail(self.viewer.username).status_code, 401)
        _, response = sign_in(self.viewer.username, REMOTE_ADDR="203.0.113.7")
        self.assertEqual(response.status_code, 429)
        self.assertEqual(response.json()["code"], "locked")
        self.assertTrue(int(response["Retry-After"]) > 0)

        LoginAttempt.objects.update(created_at=timezone.now() - timedelta(minutes=16))
        _, response = sign_in(self.viewer.username)
        self.assertEqual(response.status_code, 200)

    def test_lockout_ignores_username_case(self):
        for _ in range(5):
            self.fail(self.viewer.username.upper())
        self.assertEqual(sign_in(self.viewer.username)[1].status_code, 429)

    def test_unknown_usernames_lock_the_same_way(self):
        for _ in range(5):
            self.assertEqual(self.fail("no_such_user").status_code, 401)
        self.assertEqual(self.fail("no_such_user").status_code, 429)

    def test_many_failures_from_one_address_lock_that_address(self):
        for i in range(20):
            self.fail(f"spray_{i}", ip="198.51.100.9")
        _, response = sign_in(self.viewer.username, REMOTE_ADDR="198.51.100.9")
        self.assertEqual(response.status_code, 429)
        _, elsewhere = sign_in(self.viewer.username, REMOTE_ADDR="198.51.100.10")
        self.assertEqual(elsewhere.status_code, 200)

    def test_a_successful_sign_in_resets_the_count(self):
        for _ in range(4):
            self.fail(self.viewer.username)
        self.assertEqual(sign_in(self.viewer.username)[1].status_code, 200)
        for _ in range(4):
            self.fail(self.viewer.username)
        self.assertEqual(sign_in(self.viewer.username)[1].status_code, 200)


# ---------------------------------------------------------------- 10: privilege escalation

class PrivilegeEscalationTests(DataMixin, TestCase):
    def test_10_viewer_cannot_change_their_own_role(self):
        client, _ = sign_in(self.viewer.username)
        response = client.patch(f"/api/v1/auth/users/{self.viewer.pk}/", {"role": "admin"}, format="json")
        self.assertEqual(response.status_code, 403)
        # Nothing the client sends changes what the server reports
        me = client.get("/api/v1/auth/me/?role=admin", HTTP_X_ROLE="admin").json()["user"]
        self.assertEqual(me["role"], "viewer")
        self.assertFalse(me["permissions"]["manage_users"])
        self.viewer.refresh_from_db()
        self.assertEqual(self.viewer.profile.role, Role.VIEWER)
        self.assertFalse(self.viewer.is_staff or self.viewer.is_superuser)

    def test_sign_in_payload_cannot_carry_a_role(self):
        _, response = sign_in(self.viewer.username)
        self.assertEqual(response.json()["user"]["role"], "viewer")
        client = csrf_client()
        token = client.cookies["csrftoken"].value
        response = client.post(
            "/api/v1/auth/login/",
            {"username": self.viewer.username, "password": PASSWORD, "role": "admin", "is_superuser": True},
            format="json", HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(response.json()["user"]["role"], "viewer")

    def test_unknown_fields_are_not_mass_assigned(self):
        client, _ = sign_in(self.admin.username)
        response = client.post("/api/v1/auth/users/", {
            "username": "new_official", "is_staff": True, "is_superuser": True,
            "permissions": {"manage_users": True},
        }, format="json")
        self.assertEqual(response.status_code, 201)
        created = User.objects.get(username="new_official")
        self.assertFalse(created.is_staff or created.is_superuser)
        self.assertEqual(created.profile.role, Role.VIEWER)
        self.assertFalse(created.profile.can_export)

    def test_administrators_cannot_demote_or_deactivate_themselves(self):
        client, _ = sign_in(self.admin.username)
        url = f"/api/v1/auth/users/{self.admin.pk}/"
        self.assertEqual(client.patch(url, {"role": "viewer"}, format="json").json()["code"], "self_role_change")
        self.assertEqual(client.patch(url, {"is_active": False}, format="json").json()["code"], "self_deactivation")

    def test_django_flags_always_follow_the_role(self):
        self.viewer.is_superuser = self.viewer.is_staff = True
        self.viewer.save()
        self.viewer.refresh_from_db()
        self.assertFalse(self.viewer.is_superuser or self.viewer.is_staff)
        profile = self.viewer.profile
        profile.role = Role.ADMIN
        profile.save()
        self.viewer.refresh_from_db()
        self.assertTrue(self.viewer.is_superuser and self.viewer.is_staff)

    def test_self_registration_and_token_endpoints_are_gone(self):
        client = APIClient()
        for path in ("register/", "refresh/"):
            self.assertEqual(client.post(f"/api/v1/auth/{path}", {"username": "x", "password": "y"}, format="json").status_code, 404)

    def test_role_change_applies_to_an_open_session(self):
        viewer_client, _ = sign_in(self.viewer.username)
        admin_client, _ = sign_in(self.admin.username)
        admin_client.patch(f"/api/v1/auth/users/{self.viewer.pk}/", {"role": "admin"}, format="json")
        self.assertEqual(viewer_client.get("/api/v1/auth/users/").status_code, 200)
        admin_client.patch(f"/api/v1/auth/users/{self.viewer.pk}/", {"role": "viewer"}, format="json")
        self.assertEqual(viewer_client.get("/api/v1/auth/users/").status_code, 403)


# ---------------------------------------------------------------- administration

class UserManagementTests(DataMixin, TestCase):
    def test_create_viewer_with_a_generated_temporary_password(self):
        client, _ = sign_in(self.admin.username)
        response = client.post("/api/v1/auth/users/", {
            "username": "Joint.Secretary", "full_name": "Joint Secretary", "organisation": "MoEFCC",
        }, format="json")
        self.assertEqual(response.status_code, 201)
        body = response.json()
        self.assertEqual(body["user"]["role"], "viewer")
        self.assertFalse(body["user"]["permissions"]["export_data"])
        self.assertTrue(body["user"]["permissions"]["use_chatbot"])
        self.assertTrue(body["user"]["must_change_password"])
        self.assertEqual(body["user"]["created_by"], self.admin.username)
        # usernames are matched without regard to case at sign-in
        _, signed = sign_in("joint.secretary", body["temporary_password"])
        self.assertEqual(signed.status_code, 200)

    def test_assigned_passwords_must_pass_the_policy(self):
        client, _ = sign_in(self.admin.username)
        response = client.post("/api/v1/auth/users/", {"username": "weakling", "password": "12345678"}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("password", response.json())

    def test_usernames_are_unique_regardless_of_case(self):
        client, _ = sign_in(self.admin.username)
        response = client.post("/api/v1/auth/users/", {"username": "MOEFCC_VIEWER"}, format="json")
        self.assertEqual(response.status_code, 400)

    def test_user_list_never_includes_password_hashes(self):
        client, _ = sign_in(self.admin.username)
        response = client.get("/api/v1/auth/users/")
        text = response.content.decode()
        self.assertNotIn("pbkdf2", text)
        row = next(u for u in response.json()["users"] if u["username"] == self.viewer.username)
        for field in ("role", "is_active", "date_joined", "last_login", "can_export", "organisation"):
            self.assertIn(field, row)

    def test_administrators_reset_others_not_themselves(self):
        client, _ = sign_in(self.admin.username)
        self.assertEqual(client.post(f"/api/v1/auth/users/{self.admin.pk}/reset-password/", {}, format="json").status_code, 400)
        response = client.post(f"/api/v1/auth/users/{self.viewer.pk}/reset-password/", {}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["temporary_password"])


# ---------------------------------------------------------------- setup command

class CreatePlatformAdminCommandTests(TestCase):
    def test_password_from_the_environment(self):
        with mock.patch.dict(os.environ, {"PLATFORM_ADMIN_PASSWORD": "Env-provided-pass-2026"}):
            call_command("create_platform_admin", username="aq_admin", stdout=open(os.devnull, "w"))
        user = User.objects.get(username="aq_admin")
        self.assertTrue(user.check_password("Env-provided-pass-2026"))
        self.assertTrue(user.is_superuser and user.is_staff)
        self.assertEqual(user.profile.role, Role.ADMIN)
        self.assertFalse(user.profile.must_change_password)

    def test_generated_password_goes_to_a_private_file_and_is_temporary(self):
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, "admin.txt")
            call_command("create_platform_admin", username="aq_admin", generate=True, credentials_file=path,
                         stdout=open(os.devnull, "w"))
            password = open(path, encoding="utf-8").read().split("temporary password: ")[1].strip()
        user = User.objects.get(username="aq_admin")
        self.assertTrue(user.check_password(password))
        self.assertTrue(user.profile.must_change_password)

    def test_existing_accounts_need_an_explicit_promote(self):
        User.objects.create_user("existing", password=PASSWORD)
        with self.assertRaises(CommandError):
            call_command("create_platform_admin", username="existing", generate=True, stdout=open(os.devnull, "w"))
        call_command("create_platform_admin", username="existing", promote=True, stdout=open(os.devnull, "w"))
        self.assertEqual(AccountProfile.objects.get(user__username="existing").role, Role.ADMIN)
