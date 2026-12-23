"""
Read-only analytics API used by the dashboard.

All endpoints accept the same filters (see analytics.parse_filters):
    start, end            YYYY-MM-DD
    states                comma-separated state names
    districts, stations   comma-separated ids (from /analytics/meta/)
    seasons               winter,summer,monsoon,post_monsoon
    categories            AQI categories, e.g. Poor,Very Poor
"""
import csv
import hashlib

from django.core.cache import cache
from django.http import HttpResponse
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView

from . import analytics
from .models import ExportLog

CACHE_SECONDS = 60 * 60
# The dataset is historical; the CDN may serve a cached copy for a day and
# revalidate in the background. A new deployment purges the CDN cache.
CACHE_CONTROL = "public, max-age=300, s-maxage=86400, stale-while-revalidate=604800"


class AnalyticsThrottle(AnonRateThrottle):
    scope = "analytics"


class AnalyticsView(APIView):
    # Public, read-only data: no JWT parsing (an expired token would 401)
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [AnalyticsThrottle]

    def compute(self, filters, params):
        raise NotImplementedError

    def get(self, request):
        key = "analytics:" + hashlib.sha1(request.get_full_path().encode()).hexdigest()
        data = cache.get(key)
        if data is None:
            try:
                filters = analytics.parse_filters(request.GET)
                data = self.compute(filters, request.GET)
            except analytics.FilterError as error:
                return Response({"detail": str(error)}, status=400)
            cache.set(key, data, CACHE_SECONDS)
        response = Response(data)
        response["Cache-Control"] = CACHE_CONTROL
        return response


class MetaView(AnalyticsView):
    def compute(self, filters, params):
        return analytics.meta()


class OverviewView(AnalyticsView):
    def compute(self, filters, params):
        return analytics.overview(filters)


class TrendView(AnalyticsView):
    def compute(self, filters, params):
        fields = [f for f in params.get("fields", "").split(",") if f]
        return analytics.trend(filters, params.get("granularity", "month"), fields)


class StationsView(AnalyticsView):
    def compute(self, filters, params):
        return analytics.stations(filters, analytics.parse_metric(params))


class HeatmapsView(AnalyticsView):
    def compute(self, filters, params):
        return analytics.heatmaps(filters, analytics.parse_metric(params))


class DistributionView(AnalyticsView):
    def compute(self, filters, params):
        return analytics.distribution(filters, analytics.parse_metric(params), params.get("group", "month"))


class CorrelationView(AnalyticsView):
    def compute(self, filters, params):
        x = analytics.parse_metric(params, "x", "pm25", allow_weather=True) if params.get("x") else None
        y = analytics.parse_metric(params, "y", "pm10", allow_weather=True) if params.get("y") else None
        for key in (x, y):
            if key == "aqi":
                raise analytics.FilterError("Correlation variables are pollutant or weather measurements, not AQI")
        return analytics.correlation(filters, x, y)


class InsightsView(AnalyticsView):
    def compute(self, filters, params):
        return analytics.insights(filters, analytics.parse_metric(params))


class ExportView(APIView):
    """CSV download of the filtered daily records (JWT optional, used for the export log)."""
    permission_classes = [AllowAny]
    throttle_classes = [AnalyticsThrottle]

    def get(self, request):
        try:
            filters = analytics.parse_filters(request.GET)
        except analytics.FilterError as error:
            return Response({"detail": str(error)}, status=400)

        qs, sources, headers = analytics.export_rows(filters)
        total = qs.count()
        if total > analytics.EXPORT_MAX_ROWS:
            return Response({
                "detail": f"The selection has {total:,} rows; exports are limited to "
                          f"{analytics.EXPORT_MAX_ROWS:,}. Narrow the date range or locations.",
                "rows": total,
                "limit": analytics.EXPORT_MAX_ROWS,
            }, status=400)

        if request.user and request.user.is_authenticated:
            ExportLog.objects.create(
                user=request.user,
                export_type="csv",
                filters_used={k: v for k, v in request.GET.items()},
            )

        response = HttpResponse(content_type="text/csv; charset=utf-8")
        response["Content-Disposition"] = 'attachment; filename="air-quality-export.csv"'
        response["Cache-Control"] = "no-store"
        response.write("﻿")  # BOM so Excel reads µg/m³ correctly
        writer = csv.writer(response)
        writer.writerow(headers)
        for row in qs.values_list(*sources).iterator(chunk_size=2000):
            writer.writerow(["" if v is None else (round(v, 3) if isinstance(v, float) else v) for v in row])
        return response
