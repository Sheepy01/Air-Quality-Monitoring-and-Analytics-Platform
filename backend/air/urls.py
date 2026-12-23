from django.urls import path
from .views import (
    dashboard_summary,
    district_comparison,
    yearly_trend,
    monthly_trend,
    aqi_summary,
    dashboard_overview,
    district_dashboard,
    filter_options,
    pollution_days,
    chat_ai  
)
from . import views_analytics as va

urlpatterns = [
    path("dashboard/", dashboard_summary),
    path("district-comparison/", district_comparison),
    path("yearly-trend/", yearly_trend),
    path("monthly-trend/", monthly_trend),
    path("aqi-summary/", aqi_summary),
    path("dashboard-overview/", dashboard_overview),
    path("district-dashboard/", district_dashboard),
    path("filters/", filter_options),
    path("pollution-days/", pollution_days),
    path("chat/", chat_ai),

    # Public headline figures (landing and sign-in pages); everything else needs an account
    path("public/summary/", va.PublicSummaryView.as_view()),

    # Dashboard analytics
    path("analytics/meta/", va.MetaView.as_view()),
    path("analytics/overview/", va.OverviewView.as_view()),
    path("analytics/trend/", va.TrendView.as_view()),
    path("analytics/stations/", va.StationsView.as_view()),
    path("analytics/heatmaps/", va.HeatmapsView.as_view()),
    path("analytics/distribution/", va.DistributionView.as_view()),
    path("analytics/correlation/", va.CorrelationView.as_view()),
    path("analytics/insights/", va.InsightsView.as_view()),
    path("analytics/export/", va.ExportView.as_view()),
]
