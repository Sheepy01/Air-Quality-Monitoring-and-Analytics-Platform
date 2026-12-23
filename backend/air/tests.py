from datetime import date, timedelta

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

from accounts.roles import Role

from .aqi_utils import calculate_aqi_from_values, calculate_overall_aqi, calculate_sub_index, BREAKPOINTS
from .models import AirQualityData, Country, District, State, Station


class AqiCalculationTests(TestCase):
    def test_values_between_printed_bounds_are_interpolated(self):
        # 30.5 sits between CPCB's printed 0-30 and 31-60 bands
        self.assertAlmostEqual(calculate_sub_index(30.5, BREAKPOINTS["pm25"]), 50.83, places=2)

    def test_band_edges(self):
        self.assertEqual(calculate_sub_index(60, BREAKPOINTS["pm25"]), 100)
        self.assertEqual(calculate_sub_index(0, BREAKPOINTS["pm10"]), 0)

    def test_values_above_scale_are_capped(self):
        self.assertEqual(calculate_sub_index(999.99, BREAKPOINTS["pm25"]), 500)

    def test_invalid_readings_are_ignored(self):
        self.assertIsNone(calculate_sub_index(None, BREAKPOINTS["pm25"]))
        self.assertIsNone(calculate_sub_index(float("nan"), BREAKPOINTS["pm25"]))
        self.assertIsNone(calculate_sub_index(-3, BREAKPOINTS["pm25"]))

    def test_cpcb_rule_needs_three_pollutants_including_pm(self):
        self.assertEqual(calculate_aqi_from_values(pm25=100, no2=10)[1], "Unknown")
        self.assertEqual(calculate_aqi_from_values(no2=10, so2=10, nh3=10)[1], "Unknown")
        aqi, category, color, dominant = calculate_aqi_from_values(pm25=100, no2=10, so2=10)
        self.assertEqual((aqi, category, dominant), (233, "Poor", "pm25"))
        self.assertEqual(color, "Orange")

    def test_single_pollutant_path_used_by_chatbot(self):
        class Record:
            pm25 = 75
        aqi, category, _, dominant = calculate_overall_aqi(Record())
        self.assertEqual((aqi, category, dominant), (150, "Moderate", "pm25"))


class AnalyticsApiTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        india = Country.objects.create(name="India")
        bihar = State.objects.create(name="Bihar", country=india)
        patna = District.objects.create(name="Patna", state=bihar, latitude=25.6, longitude=85.1)
        gaya = District.objects.create(name="Gaya", state=bihar, latitude=24.8, longitude=85.0)
        cls.s1 = Station.objects.create(name="Muradpur, Patna - BSPCB", district=patna)
        cls.s2 = Station.objects.create(name="Collectorate, Gaya - BSPCB", district=gaya)

        start = date(2023, 1, 1)
        rows = []
        for i in range(120):
            day = start + timedelta(days=i)
            for station, pm25 in ((cls.s1, 150.0), (cls.s2, 40.0)):
                values = dict(pm25=pm25, pm10=pm25 * 2, no2=20.0, so2=8.0)
                aqi, category, color, dominant = calculate_aqi_from_values(**values)
                rows.append(AirQualityData(
                    station=station, date=day, year=day.year, month=day.month, day=day.day,
                    aqi=aqi, aqi_category=category, aqi_color=color, dominant_pollutant=dominant,
                    temperature=20.0 + i % 10, **values,
                ))
        # an empty day: counts towards completeness, never towards averages
        rows.append(AirQualityData(station=cls.s2, date=date(2023, 6, 1), year=2023, month=6, day=1))
        AirQualityData.objects.bulk_create(rows)

    def setUp(self):
        cache.clear()  # analytics results are cached per URL across tests
        # Analytics need a signed-in account (accounts app); a Ministry Viewer suffices
        self.client = APIClient()
        self.client.force_login(get_user_model().objects.create_user("viewer", password="unused-Passw0rd!"))

    def get(self, path, **params):
        response = self.client.get(f"/api/v1/analytics/{path}/", params)
        self.assertEqual(response.status_code, 200, response.content)
        return response.json()

    def test_overview_uses_only_measured_days(self):
        data = self.get("overview")
        self.assertEqual(data["counts"]["station_days"], 241)
        self.assertEqual(data["counts"]["days_with_data"], 240)
        self.assertEqual(data["metrics"]["pm25"]["mean"], 95.0)
        self.assertEqual(data["metrics"]["pm25"]["exceed_days"], 120)  # Patna days above 60
        self.assertEqual(data["extremes"]["pm25"]["max"]["station_id"], self.s1.id)

    def test_station_filter_changes_results(self):
        data = self.get("overview", stations=str(self.s2.id))
        self.assertEqual(data["metrics"]["pm25"]["mean"], 40.0)
        self.assertEqual(data["metrics"]["pm25"]["exceed_days"], 0)

    def test_category_and_season_filters(self):
        poor = self.get("overview", categories="Very Poor,Severe")
        self.assertEqual(poor["counts"]["stations_reporting"], 1)
        winter = self.get("overview", seasons="winter")
        self.assertEqual(winter["counts"]["first_date"], "2023-01-01")
        self.assertEqual(winter["counts"]["last_date"], "2023-02-28")

    def test_stations_ranking_and_hotspot(self):
        data = self.get("stations", metric="pm25")
        ranked = [s for s in data["stations"] if s["ranked"]]
        self.assertEqual(ranked[0]["id"], self.s1.id)
        self.assertEqual(len(data["districts"]), 2)
        self.assertEqual(data["districts"][0]["latitude"], 25.6)

    def test_trend_granularities(self):
        monthly = self.get("trend", granularity="month", fields="pm25")
        self.assertEqual(len(monthly["periods"]), 4)
        self.assertEqual(monthly["periods"][0]["pm25"], 95.0)
        self.assertNotIn("no2", monthly["periods"][0])
        daily = self.get("trend", granularity="day", fields="aqi")
        self.assertEqual(len(daily["periods"]), 120)

    def test_heatmaps_distribution_correlation_insights(self):
        heat = self.get("heatmaps", metric="pm25")
        self.assertEqual({c["month"] for c in heat["year_month"]}, {1, 2, 3, 4})
        dist = self.get("distribution", metric="pm25", group="station")
        self.assertEqual(dist["groups"][0]["median"], 150.0)
        corr = self.get("correlation", x="pm25", y="pm10")
        self.assertEqual(corr["scatter"]["spearman_rho"], 1.0)
        insights = self.get("insights", metric="pm25")
        ids = {i["id"] for i in insights["insights"]}
        self.assertIn("highest-location", ids)
        self.assertIn("exceedance", ids)

    def test_invalid_filters_return_400(self):
        self.assertEqual(self.client.get("/api/v1/analytics/overview/", {"start": "2023-13-01"}).status_code, 400)
        self.assertEqual(self.client.get("/api/v1/analytics/stations/", {"metric": "lead"}).status_code, 400)
        self.assertEqual(self.client.get("/api/v1/analytics/overview/", {"seasons": "spring"}).status_code, 400)

    def test_export_csv(self):
        admin = get_user_model().objects.create_user("exporter", password="unused-Passw0rd!")
        admin.profile.role = Role.ADMIN
        admin.profile.save()
        self.client.force_login(admin)
        response = self.client.get("/api/v1/analytics/export/", {"stations": str(self.s1.id)})
        self.assertEqual(response.status_code, 200)
        lines = response.content.decode("utf-8-sig").strip().splitlines()
        self.assertEqual(len(lines), 121)
        self.assertTrue(lines[0].startswith("date,state,district,station"))


class ChatbotStillWorksTests(TestCase):
    def test_greeting(self):
        client = APIClient()
        client.force_login(get_user_model().objects.create_user("chatter", password="unused-Passw0rd!"))
        response = client.post("/api/v1/chat/", {"message": "hello"}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertIn("Air Quality Assistant", response.json()["reply"])
