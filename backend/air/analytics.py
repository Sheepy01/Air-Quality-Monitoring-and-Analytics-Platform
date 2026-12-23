"""
Analytics engine for the dashboard.

Every function takes a parsed filter dict (see parse_filters) and returns
plain JSON-serialisable data computed from AirQualityData. Nothing here
invents values: when a statistic cannot be computed (too few observations,
pollutant not measured) it is returned as None and the caller shows that.

Conventions
- A "station-day" is one AirQualityData row (one station, one date).
- Rows where no pollutant was recorded are kept in the table by the importer
  (the CPCB export lists every calendar day); they count towards data
  completeness but never towards averages.
- "Network mean" for a day = mean of that day's station values.
- AQI is the stored CPCB daily AQI (see aqi_utils).
"""
from __future__ import annotations

import math
from datetime import date, timedelta

import numpy as np
from django.db.models import Avg, Count, F, Max, Min, Q
from django.db.models.functions import ExtractIsoWeekDay, TruncMonth, TruncWeek, TruncYear

from .aqi_utils import CATEGORIES, CATEGORY_ORDER
from .models import AirQualityData, District, State, Station

# ---------------------------------------------------------------- metadata

POLLUTANTS = ["pm25", "pm10", "no2", "so2", "co", "o3", "nh3"]
WEATHER = ["temperature", "humidity", "wind_speed"]

# NAAQS 2009 (CPCB) 24-hour limits and WHO 2021 24-hour guideline levels.
# CO and O3 limits are 8-hour/1-hour values; daily means cannot be compared
# with them, so no exceedance is computed for those two.
METRICS = {
    "aqi": {"label": "AQI", "unit": "", "naaqs": None, "who": None},
    "pm25": {"label": "PM2.5", "unit": "µg/m³", "naaqs": 60, "who": 15},
    "pm10": {"label": "PM10", "unit": "µg/m³", "naaqs": 100, "who": 45},
    "no2": {"label": "NO₂", "unit": "µg/m³", "naaqs": 80, "who": 25},
    "so2": {"label": "SO₂", "unit": "µg/m³", "naaqs": 80, "who": 40},
    "co": {"label": "CO", "unit": "mg/m³", "naaqs": None, "who": None,
           "note": "CO limits are 8-hour and 1-hour values; daily means are not comparable."},
    "o3": {"label": "O₃", "unit": "µg/m³", "naaqs": None, "who": None,
           "note": "O₃ limits are 8-hour and 1-hour values; daily means are not comparable."},
    "nh3": {"label": "NH₃", "unit": "µg/m³", "naaqs": 400, "who": None},
}

WEATHER_META = {
    "temperature": {"label": "Temperature", "unit": "°C"},
    "humidity": {"label": "Relative humidity", "unit": "%"},
    "wind_speed": {"label": "Wind speed", "unit": "m/s"},
}

# India Meteorological Department seasons
SEASONS = {
    "winter": {"label": "Winter (Jan–Feb)", "months": [1, 2]},
    "summer": {"label": "Pre-monsoon (Mar–May)", "months": [3, 4, 5]},
    "monsoon": {"label": "Monsoon (Jun–Sep)", "months": [6, 7, 8, 9]},
    "post_monsoon": {"label": "Post-monsoon (Oct–Dec)", "months": [10, 11, 12]},
}
MONTH_TO_SEASON = {m: key for key, s in SEASONS.items() for m in s["months"]}

CATEGORY_BOUNDS = []
_lower = 0
for upper, name, _color in CATEGORIES:
    CATEGORY_BOUNDS.append({"name": name, "min": _lower, "max": None if math.isinf(upper) else upper})
    _lower = upper + 1

POOR_OR_WORSE = ["Poor", "Very Poor", "Severe"]

HAS_DATA = Q()
for _p in POLLUTANTS:
    HAS_DATA |= Q(**{f"{_p}__isnull": False})

# Minimum observations before a location/period is ranked or compared
MIN_DAYS = 30


class FilterError(ValueError):
    pass


# ---------------------------------------------------------------- helpers

def num(value, digits=1):
    """Round a number for JSON; None/NaN/inf become None."""
    if value is None:
        return None
    try:
        value = float(value)
    except (TypeError, ValueError):
        return None
    if math.isnan(value) or math.isinf(value):
        return None
    return round(value, digits)


def _csv(params, name):
    raw = params.get(name, "")
    return [item.strip() for item in raw.split(",") if item.strip()]


def _ids(params, name):
    try:
        return [int(v) for v in _csv(params, name)]
    except ValueError:
        raise FilterError(f"'{name}' must be a comma-separated list of ids")


def _date(params, name):
    raw = params.get(name)
    if not raw:
        return None
    try:
        return date.fromisoformat(raw)
    except ValueError:
        raise FilterError(f"'{name}' must be a date in YYYY-MM-DD format")


def parse_filters(params):
    filters = {
        "start": _date(params, "start"),
        "end": _date(params, "end"),
        "states": _csv(params, "states"),
        "districts": _ids(params, "districts"),
        "stations": _ids(params, "stations"),
        "seasons": _csv(params, "seasons"),
        "categories": _csv(params, "categories"),
    }
    if filters["start"] and filters["end"] and filters["start"] > filters["end"]:
        raise FilterError("'start' must be on or before 'end'")
    bad = [s for s in filters["seasons"] if s not in SEASONS]
    if bad:
        raise FilterError(f"Unknown season(s): {', '.join(bad)}")
    bad = [c for c in filters["categories"] if c not in CATEGORY_ORDER]
    if bad:
        raise FilterError(f"Unknown AQI categories: {', '.join(bad)}")
    return filters


def parse_metric(params, name="metric", default="aqi", allow_weather=False):
    metric = params.get(name) or default
    allowed = list(METRICS) + (WEATHER if allow_weather else [])
    if metric not in allowed:
        raise FilterError(f"'{name}' must be one of: {', '.join(allowed)}")
    return metric


def filtered_queryset(filters):
    qs = AirQualityData.objects.all()
    if filters.get("start"):
        qs = qs.filter(date__gte=filters["start"])
    if filters.get("end"):
        qs = qs.filter(date__lte=filters["end"])
    if filters.get("states"):
        qs = qs.filter(station__district__state__name__in=filters["states"])
    if filters.get("districts"):
        qs = qs.filter(station__district_id__in=filters["districts"])
    if filters.get("stations"):
        qs = qs.filter(station_id__in=filters["stations"])
    if filters.get("seasons"):
        months = [m for s in filters["seasons"] for m in SEASONS[s]["months"]]
        qs = qs.filter(month__in=months)
    if filters.get("categories"):
        qs = qs.filter(aqi_category__in=filters["categories"])
    return qs


def fetch_columns(qs, fields):
    """values_list -> {field: float ndarray} with NaN for missing values."""
    rows = list(qs.values_list(*fields))
    if not rows:
        return {f: np.array([], dtype=float) for f in fields}
    arr = np.array(rows, dtype=float)
    return {f: arr[:, i] for i, f in enumerate(fields)}


def describe(values):
    values = values[~np.isnan(values)]
    n = int(values.size)
    if n == 0:
        return {"n": 0, "mean": None, "median": None, "sd": None, "min": None, "max": None,
                "p5": None, "p25": None, "p75": None, "p95": None}
    p5, p25, p50, p75, p95 = np.percentile(values, [5, 25, 50, 75, 95])
    return {
        "n": n,
        "mean": num(values.mean()),
        "median": num(p50),
        "sd": num(values.std(ddof=1)) if n > 1 else None,
        "min": num(values.min(), 2),
        "max": num(values.max(), 2),
        "p5": num(p5), "p25": num(p25), "p75": num(p75), "p95": num(p95),
    }


def exceedance_q(metric):
    """Q selecting station-days above the metric's 24-h limit (AQI: Poor or worse)."""
    if metric == "aqi":
        return Q(aqi__gt=200)
    limit = METRICS.get(metric, {}).get("naaqs")
    return Q(**{f"{metric}__gt": limit}) if limit else None


def station_lookup():
    stations = Station.objects.select_related("district__state").all()
    return {
        s.id: {
            "id": s.id,
            "name": s.name,
            "short_name": s.name.rsplit(" - ", 1)[0],
            "agency": s.name.rsplit(" - ", 1)[1] if " - " in s.name else None,
            "district_id": s.district_id,
            "district": s.district.name,
            "state": s.district.state.name,
            "latitude": s.district.latitude,
            "longitude": s.district.longitude,
        }
        for s in stations
    }


def weighted_mean(pairs):
    """pairs of (mean, n) -> overall mean."""
    total = sum(n for m, n in pairs if m is not None and n)
    if not total:
        return None
    return sum(m * n for m, n in pairs if m is not None and n) / total


def rankdata(values):
    """Average ranks (1-based), ties share their mean rank."""
    _, inverse, counts = np.unique(values, return_inverse=True, return_counts=True)
    cumulative = np.cumsum(counts)
    average = cumulative - (counts - 1) / 2.0
    return average[inverse]


def pearson(a, b):
    if a.size < 3:
        return None
    sa, sb = a.std(), b.std()
    if sa == 0 or sb == 0:
        return None
    return float(((a - a.mean()) * (b - b.mean())).mean() / (sa * sb))


def spearman(a, b):
    return pearson(rankdata(a), rankdata(b))


# ---------------------------------------------------------------- meta

def meta():
    data_rows = AirQualityData.objects.filter(HAS_DATA)
    bounds = data_rows.aggregate(first=Min("date"), last=Max("date"))
    years = sorted(set(data_rows.values_list("year", flat=True).distinct()))

    station_stats = {
        row["station_id"]: row
        for row in data_rows.values("station_id").annotate(
            days=Count("id"), first=Min("date"), last=Max("date")
        )
    }

    states = []
    for state in State.objects.order_by("name"):
        districts = []
        for district in District.objects.filter(state=state).order_by("name"):
            stations = []
            for station in Station.objects.filter(district=district).order_by("name"):
                stats = station_stats.get(station.id, {})
                stations.append({
                    "id": station.id,
                    "name": station.name,
                    "short_name": station.name.rsplit(" - ", 1)[0],
                    "days_with_data": stats.get("days", 0),
                    "first_date": stats.get("first"),
                    "last_date": stats.get("last"),
                })
            districts.append({
                "id": district.id,
                "name": district.name,
                "latitude": district.latitude,
                "longitude": district.longitude,
                "location_source": district.location_source,
                "stations": stations,
            })
        states.append({"name": state.name, "districts": districts})

    return {
        "date_range": {"min": bounds["first"], "max": bounds["last"]},
        "years": years,
        "states": states,
        "metrics": [{"key": k, **v} for k, v in METRICS.items()],
        "weather": [{"key": k, **v} for k, v in WEATHER_META.items()],
        "categories": CATEGORY_BOUNDS,
        "seasons": [{"key": k, "label": v["label"], "months": v["months"]} for k, v in SEASONS.items()],
        "totals": {
            "station_days": AirQualityData.objects.count(),
            "station_days_with_data": data_rows.count(),
            "stations": Station.objects.count(),
        },
    }


# ---------------------------------------------------------------- overview

def overview(filters):
    qs = filtered_queryset(filters)
    data_qs = qs.filter(HAS_DATA)

    counts = qs.aggregate(
        station_days=Count("id"),
        with_data=Count("id", filter=HAS_DATA),
        aqi_days=Count("aqi"),
        stations=Count("station", distinct=True, filter=HAS_DATA),
        first=Min("date", filter=HAS_DATA),
        last=Max("date", filter=HAS_DATA),
    )

    rows = list(data_qs.values_list("station_id", "date", "aqi_category", "dominant_pollutant",
                                    "aqi", *POLLUTANTS, *WEATHER))
    numeric = ["aqi", *POLLUTANTS, *WEATHER]
    if rows:
        matrix = np.array([r[4:] for r in rows], dtype=float)
    else:
        matrix = np.empty((0, len(numeric)))
    columns = {key: matrix[:, i] for i, key in enumerate(numeric)}

    metrics = {}
    for key in ["aqi", *POLLUTANTS]:
        values = columns[key]
        stats = describe(values)
        limit = METRICS[key]["naaqs"]
        valid = values[~np.isnan(values)]
        if key == "aqi":
            exceed = int((valid > 200).sum())
        elif limit:
            exceed = int((valid > limit).sum())
        else:
            exceed = None
        stats["exceed_days"] = exceed
        stats["exceed_pct"] = num(100 * exceed / valid.size) if exceed is not None and valid.size else None
        metrics[key] = stats

    weather = {key: describe(columns[key]) for key in WEATHER}

    category_counts = {
        row["aqi_category"]: row["n"]
        for row in data_qs.exclude(aqi__isnull=True).values("aqi_category").annotate(n=Count("id"))
    }
    total_categorised = sum(category_counts.values())
    categories = [
        {
            "category": name,
            "count": category_counts.get(name, 0),
            "share": num(100 * category_counts.get(name, 0) / total_categorised) if total_categorised else None,
        }
        for name in CATEGORY_ORDER
    ]

    dominant_counts = {
        row["dominant_pollutant"]: row["n"]
        for row in data_qs.exclude(dominant_pollutant__isnull=True)
        .values("dominant_pollutant").annotate(n=Count("id"))
    }
    total_dominant = sum(dominant_counts.values())
    dominant = sorted(
        [
            {"pollutant": key, "count": n, "share": num(100 * n / total_dominant)}
            for key, n in dominant_counts.items()
        ],
        key=lambda item: -item["count"],
    )

    lookup = station_lookup()

    def observation(index, key):
        station_id, day, category, dominant = rows[index][:4]
        station = lookup.get(station_id, {})
        return {
            "value": num(columns[key][index], 2),
            "date": day,
            "station_id": station_id,
            "station": station.get("short_name"),
            "district": station.get("district"),
            "category": category,
            "dominant_pollutant": dominant,
        }

    extremes = {}
    for key in ["aqi", *POLLUTANTS]:
        values = columns[key]
        valid = np.flatnonzero(~np.isnan(values))
        if valid.size == 0:
            extremes[key] = {"max": None, "min": None}
            continue
        # earliest date wins ties (rows are not ordered, so pick explicitly)
        hi = values[valid].max()
        lo = values[valid].min()
        hi_idx = min((i for i in valid if values[i] == hi), key=lambda i: rows[i][1])
        lo_idx = min((i for i in valid if values[i] == lo), key=lambda i: rows[i][1])
        extremes[key] = {"max": observation(hi_idx, key), "min": observation(lo_idx, key)}

    return {
        "counts": {
            "station_days": counts["station_days"],
            "days_with_data": counts["with_data"],
            "aqi_days": counts["aqi_days"],
            "stations_reporting": counts["stations"],
            "completeness_pct": num(100 * counts["with_data"] / counts["station_days"])
            if counts["station_days"] else None,
            "first_date": counts["first"],
            "last_date": counts["last"],
        },
        "metrics": metrics,
        "weather": weather,
        "categories": categories,
        "dominant_pollutants": dominant,
        "extremes": extremes,
    }


# ---------------------------------------------------------------- trend

TRUNC = {"week": TruncWeek, "month": TruncMonth, "year": TruncYear}


def trend(filters, granularity, fields=None):
    fields = [f for f in (fields or []) if f in ["aqi", *POLLUTANTS, *WEATHER]] or ["aqi", *POLLUTANTS, *WEATHER]
    if granularity not in ("day", "week", "month", "year"):
        raise FilterError("'granularity' must be day, week, month or year")

    qs = filtered_queryset(filters).filter(HAS_DATA)
    if granularity == "day":
        grouped = qs.annotate(period=F("date"))
    else:
        grouped = qs.annotate(period=TRUNC[granularity]("date"))

    aggregates = {
        "n": Count("id"),
        "stations": Count("station", distinct=True),
        **{key: Avg(key) for key in fields},
    }
    rows = grouped.values("period").annotate(**aggregates).order_by("period")
    periods = [
        {
            "period": row["period"],
            "n": row["n"],
            "stations": row["stations"],
            **{key: num(row[key]) for key in fields},
        }
        for row in rows
    ]

    category_rows = (
        grouped.exclude(aqi__isnull=True)
        .values("period", "aqi_category").annotate(n=Count("id")).order_by("period")
    )
    by_period = {}
    for row in category_rows:
        by_period.setdefault(row["period"], {name: 0 for name in CATEGORY_ORDER})[row["aqi_category"]] = row["n"]

    return {
        "granularity": granularity,
        "periods": periods,
        "categories": [{"period": period, "counts": counts} for period, counts in sorted(by_period.items())],
    }


# ---------------------------------------------------------------- stations

def stations(filters, metric):
    qs = filtered_queryset(filters)
    exceed = exceedance_q(metric)

    aggregates = {
        "station_days": Count("id"),
        "days_with_data": Count("id", filter=HAS_DATA),
        "days": Count(metric),
        "mean": Avg(metric),
        "max": Max(metric),
        "min": Min(metric),
        "first": Min("date", filter=HAS_DATA),
        "last": Max("date", filter=HAS_DATA),
        **{f"avg_{key}": Avg(key) for key in ["aqi", *POLLUTANTS]},
        **{f"cat_{i}": Count("id", filter=Q(aqi_category=name)) for i, name in enumerate(CATEGORY_ORDER)},
    }
    if exceed is not None:
        aggregates["exceed"] = Count("id", filter=exceed)
    who = METRICS.get(metric, {}).get("who")
    if who:
        aggregates["exceed_who"] = Count("id", filter=Q(**{f"{metric}__gt": who}))

    rows = list(qs.values("station_id").annotate(**aggregates))

    dominant = {}
    for row in (
        qs.exclude(dominant_pollutant__isnull=True)
        .values("station_id", "dominant_pollutant").annotate(n=Count("id"))
    ):
        best = dominant.get(row["station_id"])
        if best is None or row["n"] > best[1]:
            dominant[row["station_id"]] = (row["dominant_pollutant"], row["n"])

    lookup = station_lookup()
    result = []
    for row in rows:
        info = lookup.get(row["station_id"])
        if not info:
            continue
        categories = {name: row[f"cat_{i}"] for i, name in enumerate(CATEGORY_ORDER)}
        categorised = sum(categories.values())
        exceed_days = row.get("exceed")
        result.append({
            **info,
            "station_days": row["station_days"],
            "days_with_data": row["days_with_data"],
            "completeness_pct": num(100 * row["days_with_data"] / row["station_days"]) if row["station_days"] else None,
            "days": row["days"],
            "mean": num(row["mean"]),
            "min": num(row["min"], 2),
            "max": num(row["max"], 2),
            "first_date": row["first"],
            "last_date": row["last"],
            "exceed_days": exceed_days,
            "exceed_pct": num(100 * exceed_days / row["days"]) if exceed_days is not None and row["days"] else None,
            "exceed_who_days": row.get("exceed_who"),
            "exceed_who_pct": num(100 * row["exceed_who"] / row["days"]) if row.get("exceed_who") is not None and row["days"] else None,
            "poor_or_worse_pct": num(100 * sum(categories[c] for c in POOR_OR_WORSE) / categorised) if categorised else None,
            "categories": categories,
            "averages": {key: num(row[f"avg_{key}"]) for key in ["aqi", *POLLUTANTS]},
            "dominant_pollutant": dominant.get(row["station_id"], (None, 0))[0],
        })

    ranked = [s for s in result if s["days"] >= MIN_DAYS and s["mean"] is not None]
    threshold = float(np.percentile([s["mean"] for s in ranked], 75)) if len(ranked) >= 4 else None
    for s in result:
        s["ranked"] = s in ranked
        s["hotspot"] = bool(threshold is not None and s["ranked"] and s["mean"] >= threshold)
    # Ties broken by name then id, so ranks don't depend on database row order
    ranked.sort(key=lambda s: (-s["mean"], s["name"].casefold(), s["id"]))
    for position, s in enumerate(ranked, start=1):
        s["rank"] = position
    result.sort(key=lambda s: (s.get("rank") is None, s.get("rank") or 0, s["name"].casefold(), s["id"]))

    # District roll-up (map markers sit at town level)
    districts = {}
    for s in result:
        d = districts.setdefault(s["district_id"], {
            "district_id": s["district_id"], "district": s["district"], "state": s["state"],
            "latitude": s["latitude"], "longitude": s["longitude"],
            "station_ids": [], "_pairs": [], "days": 0, "exceed_days": 0 if s["exceed_days"] is not None else None,
            "categories": {name: 0 for name in CATEGORY_ORDER}, "max": None,
        })
        d["station_ids"].append(s["id"])
        d["_pairs"].append((s["mean"], s["days"]))
        d["days"] += s["days"]
        if d["exceed_days"] is not None and s["exceed_days"] is not None:
            d["exceed_days"] += s["exceed_days"]
        for name, n in s["categories"].items():
            d["categories"][name] += n
        if s["max"] is not None and (d["max"] is None or s["max"] > d["max"]):
            d["max"] = s["max"]

    district_list = []
    for d in districts.values():
        mean = weighted_mean(d.pop("_pairs"))
        categorised = sum(d["categories"].values())
        d["mean"] = num(mean)
        d["exceed_pct"] = num(100 * d["exceed_days"] / d["days"]) if d["exceed_days"] is not None and d["days"] else None
        d["poor_or_worse_pct"] = num(100 * sum(d["categories"][c] for c in POOR_OR_WORSE) / categorised) if categorised else None
        d["hotspot"] = any(s["hotspot"] for s in result if s["district_id"] == d["district_id"])
        district_list.append(d)
    district_list.sort(key=lambda d: (d["mean"] is None, -(d["mean"] or 0), d["district"].casefold()))

    return {
        "metric": metric,
        "hotspot_threshold": num(threshold),
        "min_days_for_ranking": MIN_DAYS,
        "stations": result,
        "districts": district_list,
    }


# ---------------------------------------------------------------- heatmaps

def heatmaps(filters, metric):
    qs = filtered_queryset(filters)
    measured = qs.exclude(**{f"{metric}__isnull": True})

    year_month = [
        {"year": r["year"], "month": r["month"], "mean": num(r["mean"]), "n": r["n"]}
        for r in measured.values("year", "month").annotate(mean=Avg(metric), n=Count("id")).order_by("year", "month")
    ]

    weekday_month = [
        {"weekday": r["weekday"], "month": r["month"], "mean": num(r["mean"]), "n": r["n"]}
        for r in measured.annotate(weekday=ExtractIsoWeekDay("date"))
        .values("weekday", "month").annotate(mean=Avg(metric), n=Count("id")).order_by("weekday", "month")
    ]

    station_month = [
        {"station_id": r["station_id"], "month": r["month"], "mean": num(r["mean"]), "n": r["n"]}
        for r in measured.values("station_id", "month").annotate(mean=Avg(metric), n=Count("id")).order_by("station_id", "month")
    ]

    daily = [
        {"date": r["date"], "mean": num(r["mean"]), "stations": r["stations"]}
        for r in measured.values("date").annotate(mean=Avg(metric), stations=Count("id")).order_by("date")
    ]

    # Season x year, weighted by observations
    seasons = {}
    for cell in year_month:
        key = (cell["year"], MONTH_TO_SEASON[cell["month"]])
        seasons.setdefault(key, []).append((cell["mean"], cell["n"]))
    season_year = [
        {"year": year, "season": season, "mean": num(weighted_mean(pairs)), "n": sum(n for _, n in pairs)}
        for (year, season), pairs in sorted(seasons.items())
    ]

    # Station x year data completeness (any pollutant recorded)
    coverage = [
        {
            "station_id": r["station_id"], "year": r["year"],
            "station_days": r["rows"], "days_with_data": r["with_data"],
            "pct": num(100 * r["with_data"] / r["rows"]) if r["rows"] else None,
        }
        for r in qs.values("station_id", "year").annotate(rows=Count("id"), with_data=Count("id", filter=HAS_DATA))
        .order_by("station_id", "year")
    ]

    lookup = station_lookup()
    used = sorted({c["station_id"] for c in station_month} | {c["station_id"] for c in coverage},
                  key=lambda i: (lookup.get(i, {}).get("district", "").casefold(), lookup.get(i, {}).get("name", "").casefold(), i))

    return {
        "metric": metric,
        "year_month": year_month,
        "weekday_month": weekday_month,
        "station_month": station_month,
        "season_year": season_year,
        "daily": daily,
        "coverage": coverage,
        "stations": [
            {k: lookup[i][k] for k in ("id", "name", "short_name", "district", "state")}
            for i in used if i in lookup
        ],
    }


# ---------------------------------------------------------------- distribution

def nice_step(raw):
    if raw <= 0:
        return 1
    exponent = math.floor(math.log10(raw))
    fraction = raw / 10 ** exponent
    for nice in (1, 2, 2.5, 5, 10):
        if fraction <= nice:
            return nice * 10 ** exponent
    return 10 ** (exponent + 1)


def box_stats(values):
    values = np.sort(values[~np.isnan(values)])
    if values.size == 0:
        return None
    q1, median, q3 = np.percentile(values, [25, 50, 75])
    iqr = q3 - q1
    low_fence, high_fence = q1 - 1.5 * iqr, q3 + 1.5 * iqr
    inside = values[(values >= low_fence) & (values <= high_fence)]
    return {
        "n": int(values.size),
        "mean": num(values.mean()),
        "q1": num(q1), "median": num(median), "q3": num(q3),
        "whisker_low": num(inside.min() if inside.size else values.min()),
        "whisker_high": num(inside.max() if inside.size else values.max()),
        "min": num(values.min(), 2), "max": num(values.max(), 2),
        "outliers_low": int((values < low_fence).sum()),
        "outliers_high": int((values > high_fence).sum()),
    }


def distribution(filters, metric, group):
    group_fields = {"month": "month", "year": "year", "season": "month", "station": "station_id"}
    if group not in group_fields:
        raise FilterError("'group' must be month, year, season or station")

    measured = filtered_queryset(filters).exclude(**{f"{metric}__isnull": True})
    rows = list(measured.values_list(group_fields[group], metric))
    if not rows:
        return {"metric": metric, "group": group, "summary": describe(np.array([])), "histogram": None, "groups": []}

    keys = np.array([r[0] for r in rows])
    values = np.array([r[1] for r in rows], dtype=float)

    # Histogram: AQI uses fixed 25-point bins; concentrations use "nice" bins up to the 99th percentile
    if metric == "aqi":
        edges = np.arange(0, 525, 25, dtype=float)
        overflow_from = None
    else:
        upper = float(np.percentile(values, 99))
        step = nice_step(upper / 24) if upper > 0 else 1
        top = math.ceil(upper / step) * step if upper > 0 else step
        edges = np.arange(0, top + step / 2, step, dtype=float)
        overflow_from = float(edges[-1])
    counts, _ = np.histogram(np.clip(values, 0, edges[-1]), bins=edges)
    overflow = int((values > edges[-1]).sum()) if overflow_from is not None else 0
    if overflow_from is not None:
        # values above the last edge were clipped into the last bin; report them separately
        counts[-1] -= overflow
    histogram = {
        "bins": [{"from": num(edges[i], 2), "to": num(edges[i + 1], 2), "count": int(counts[i])} for i in range(len(counts))],
        "overflow": {"from": num(overflow_from, 2), "count": overflow} if overflow_from is not None else None,
    }

    if group == "season":
        keys = np.array([MONTH_TO_SEASON[int(k)] for k in keys])
        order = list(SEASONS)
    else:
        order = sorted(set(keys.tolist()))

    lookup = station_lookup() if group == "station" else {}
    groups = []
    for key in order:
        stats = box_stats(values[keys == key])
        if not stats:
            continue
        label = {
            "month": lambda k: date(2000, int(k), 1).strftime("%b"),
            "year": lambda k: str(k),
            "season": lambda k: SEASONS[k]["label"],
            "station": lambda k: lookup.get(int(k), {}).get("short_name", str(k)),
        }[group](key)
        entry = {"key": key if group == "season" else int(key), "label": label, **stats}
        if group == "station":
            entry["district"] = lookup.get(int(key), {}).get("district")
        groups.append(entry)
    if group == "station":
        groups.sort(key=lambda g: (-(g["median"] or 0), str(g["label"]).casefold()))

    return {"metric": metric, "group": group, "summary": describe(values), "histogram": histogram, "groups": groups}


# ---------------------------------------------------------------- correlation

CORRELATION_VARS = POLLUTANTS + WEATHER


def correlation(filters, x, y):
    qs = filtered_queryset(filters).filter(HAS_DATA)
    columns = fetch_columns(qs, CORRELATION_VARS)

    matrix = []
    for i, a in enumerate(CORRELATION_VARS):
        for j, b in enumerate(CORRELATION_VARS):
            if j < i:
                continue
            va, vb = columns[a], columns[b]
            mask = ~np.isnan(va) & ~np.isnan(vb)
            n = int(mask.sum())
            rho = 1.0 if a == b and n else (spearman(va[mask], vb[mask]) if n >= MIN_DAYS else None)
            matrix.append({"x": a, "y": b, "rho": num(rho, 2), "n": n})

    scatter = None
    if x and y:
        vx, vy = columns[x], columns[y]
        mask = ~np.isnan(vx) & ~np.isnan(vy)
        px, py = vx[mask], vy[mask]
        if px.size >= MIN_DAYS:
            x_lo, x_hi = (float(v) for v in np.percentile(px, [0.5, 99.5]))
            y_lo, y_hi = (float(v) for v in np.percentile(py, [0.5, 99.5]))
            bins = 32
            if x_hi <= x_lo:
                x_hi = x_lo + 1
            if y_hi <= y_lo:
                y_hi = y_lo + 1
            inside = (px >= x_lo) & (px <= x_hi) & (py >= y_lo) & (py <= y_hi)
            counts, x_edges, y_edges = np.histogram2d(px[inside], py[inside], bins=bins,
                                                      range=[[x_lo, x_hi], [y_lo, y_hi]])
            slope, intercept = np.polyfit(px, py, 1)
            scatter = {
                "x": x, "y": y, "n": int(px.size),
                "outside_range": int((~inside).sum()),
                "x_edges": [num(e, 2) for e in x_edges],
                "y_edges": [num(e, 2) for e in y_edges],
                "cells": [
                    {"xi": xi, "yi": yi, "count": int(counts[xi, yi])}
                    for xi in range(bins) for yi in range(bins) if counts[xi, yi] > 0
                ],
                "pearson_r": num(pearson(px, py), 2),
                "spearman_rho": num(spearman(px, py), 2),
                "fit": {"slope": num(slope, 4), "intercept": num(intercept, 3)},
            }

    return {
        "variables": [
            {"key": k, **(METRICS.get(k) or WEATHER_META[k])} for k in CORRELATION_VARS
        ],
        "method": "Spearman rank correlation on station-days where both variables were recorded "
                  f"(pairs with fewer than {MIN_DAYS} station-days are left blank).",
        "matrix": matrix,
        "scatter": scatter,
    }


# ---------------------------------------------------------------- insights

def _shift_year(d, years):
    try:
        return d.replace(year=d.year + years)
    except ValueError:  # 29 Feb
        return d.replace(year=d.year + years, day=28)


def _fmt(value, metric):
    unit = METRICS[metric]["unit"]
    return f"{value:.1f}{(' ' + unit) if unit else ''}"


def insights(filters, metric):
    meta_m = METRICS[metric]
    label = meta_m["label"]
    found = []
    qs = filtered_queryset(filters)
    measured = qs.exclude(**{f"{metric}__isnull": True})

    n_total = measured.count()
    if n_total == 0:
        return {"metric": metric, "insights": [], "anomalies": [], "episodes": [],
                "note": f"No {label} observations match the current filters."}

    overall_mean = measured.aggregate(v=Avg(metric))["v"]

    # 1-2. Highest and lowest locations
    station_rows = [
        r for r in measured.values("station_id").annotate(mean=Avg(metric), n=Count("id"))
        if r["n"] >= MIN_DAYS
    ]
    lookup = station_lookup()
    if len(station_rows) >= 2:
        top = max(station_rows, key=lambda r: r["mean"])
        low = min(station_rows, key=lambda r: r["mean"])
        top_s, low_s = lookup[top["station_id"]], lookup[low["station_id"]]
        diff = 100 * (top["mean"] - overall_mean) / overall_mean if overall_mean else None
        found.append({
            "id": "highest-location", "kind": "location", "severity": "warning",
            "title": f"Highest {label}: {top_s['short_name']}",
            "detail": f"Mean {label} of {_fmt(top['mean'], metric)} over {top['n']:,} station-days"
                      + (f", {diff:.0f}% above the mean of all selected stations ({_fmt(overall_mean, metric)})." if diff is not None else "."),
            "method": f"Station means of daily values; only stations with at least {MIN_DAYS} days are ranked. "
                      "Stations measured mostly in one season can rank higher or lower than a full-year mean would.",
            "station_id": top["station_id"],
        })
        found.append({
            "id": "lowest-location", "kind": "location", "severity": "positive",
            "title": f"Lowest {label}: {low_s['short_name']}",
            "detail": f"Mean {label} of {_fmt(low['mean'], metric)} over {low['n']:,} station-days.",
            "method": f"Station means of daily values; only stations with at least {MIN_DAYS} days are ranked.",
            "station_id": low["station_id"],
        })

    # 3. Change against the same period one year earlier, same stations
    end = filters.get("end") or measured.aggregate(v=Max("date"))["v"]
    start = filters.get("start") or (_shift_year(end, -1) + timedelta(days=1))
    current_f = {**filters, "start": start, "end": end}
    previous_f = {**filters, "start": _shift_year(start, -1), "end": _shift_year(end, -1)}

    def station_means(f):
        return {
            r["station_id"]: (r["mean"], r["n"])
            for r in filtered_queryset(f).exclude(**{f"{metric}__isnull": True})
            .values("station_id").annotate(mean=Avg(metric), n=Count("id"))
            if r["n"] >= MIN_DAYS
        }

    current, previous = station_means(current_f), station_means(previous_f)
    common = sorted(set(current) & set(previous))
    if common:
        now = weighted_mean([current[s] for s in common])
        before = weighted_mean([previous[s] for s in common])
        if before:
            change = 100 * (now - before) / before
            worse = change > 0
            found.append({
                "id": "year-on-year", "kind": "trend",
                "severity": "warning" if change > 5 else ("positive" if change < -5 else "info"),
                "title": f"{label} {'up' if worse else 'down'} {abs(change):.1f}% on the previous year",
                "detail": f"{start:%d %b %Y} – {end:%d %b %Y}: {_fmt(now, metric)}, against "
                          f"{_fmt(before, metric)} for the same dates a year earlier ({len(common)} stations with data in both periods).",
                "method": f"Mean of station-days for stations with at least {MIN_DAYS} days in both periods; "
                          "the comparison period is the selected range shifted back one year.",
            })

    # 4. Seasonality
    months = list(measured.values("month").annotate(mean=Avg(metric), n=Count("id")).order_by("month"))
    months = [m for m in months if m["n"] >= MIN_DAYS]
    if len(months) >= 3:
        worst = max(months, key=lambda m: m["mean"])
        best = min(months, key=lambda m: m["mean"])
        ratio = worst["mean"] / best["mean"] if best["mean"] else None
        found.append({
            "id": "seasonality", "kind": "season", "severity": "info",
            "title": f"{date(2000, worst['month'], 1):%B} is the most polluted month",
            "detail": f"Mean {label} in {date(2000, worst['month'], 1):%B} is {_fmt(worst['mean'], metric)}"
                      + (f", {ratio:.1f}× the {date(2000, best['month'], 1):%B} mean of {_fmt(best['mean'], metric)}." if ratio else "."),
            "method": "Mean of all station-days in each calendar month across the selected years.",
        })

    # 5. Exceedance of the 24-hour limit
    limit = meta_m["naaqs"]
    if metric == "aqi":
        poor = measured.filter(aqi__gt=200).count()
        found.append({
            "id": "exceedance", "kind": "exceedance",
            "severity": "critical" if poor / n_total > 0.25 else ("warning" if poor else "positive"),
            "title": f"{100 * poor / n_total:.1f}% of station-days were Poor or worse",
            "detail": f"{poor:,} of {n_total:,} station-days had an AQI above 200 (Poor, Very Poor or Severe).",
            "method": "Count of station-days with daily AQI > 200 (CPCB categories).",
        })
    elif limit:
        above = measured.filter(**{f"{metric}__gt": limit}).count()
        found.append({
            "id": "exceedance", "kind": "exceedance",
            "severity": "critical" if above / n_total > 0.25 else ("warning" if above else "positive"),
            "title": f"{label} exceeded the 24-hour NAAQS on {100 * above / n_total:.1f}% of station-days",
            "detail": f"{above:,} of {n_total:,} station-days were above the NAAQS limit of {limit} {meta_m['unit']}.",
            "method": "Daily mean compared with the NAAQS (2009) 24-hour limit.",
        })

    # 6. Main pollutant on Poor-or-worse days
    poor_days = qs.filter(aqi_category__in=POOR_OR_WORSE).exclude(dominant_pollutant__isnull=True)
    dominant = list(poor_days.values("dominant_pollutant").annotate(n=Count("id")).order_by("-n"))
    total_poor = sum(d["n"] for d in dominant)
    if total_poor:
        lead = dominant[0]
        found.append({
            "id": "dominant", "kind": "pollutant", "severity": "info",
            "title": f"{METRICS[lead['dominant_pollutant']]['label']} drives most poor-air days",
            "detail": f"It set the AQI on {100 * lead['n'] / total_poor:.0f}% of the {total_poor:,} station-days rated Poor or worse.",
            "method": "The dominant pollutant is the one with the highest CPCB sub-index on that day.",
        })

    # Network daily series (for episodes and anomalies)
    stations_selected = measured.values("station_id").distinct().count()
    min_stations = min(3, stations_selected)
    daily = [
        r for r in measured.values("date").annotate(mean=Avg(metric), n=Count("id")).order_by("date")
        if r["n"] >= min_stations
    ]

    # 7. Longest episode of Poor-or-worse network AQI
    episodes = []
    if metric == "aqi" and daily:
        def close(run):
            if len(run) >= 3:
                episodes.append({
                    "start": run[0]["date"], "end": run[-1]["date"], "days": len(run),
                    "peak": num(max(x["mean"] for x in run)),
                    "mean": num(sum(x["mean"] for x in run) / len(run)),
                })

        run = []
        for r in daily:
            if r["mean"] > 200 and run and (r["date"] - run[-1]["date"]).days == 1:
                run.append(r)
            else:
                close(run)
                run = [r] if r["mean"] > 200 else []
        close(run)
        episodes.sort(key=lambda e: (-e["days"], -(e["peak"] or 0)))
        if episodes:
            longest = episodes[0]
            found.append({
                "id": "episode", "kind": "episode", "severity": "critical",
                "title": f"Longest poor-air episode: {longest['days']} consecutive days",
                "detail": f"{longest['start']:%d %b %Y} – {longest['end']:%d %b %Y}: network mean AQI stayed above 200 "
                          f"(peak {longest['peak']:.0f}). {len(episodes)} episodes of 3+ days in total.",
                "method": f"Daily mean AQI across stations (days with at least {min_stations} stations reporting); "
                          "an episode is 3 or more consecutive days above 200.",
            })

    # 8. Anomalies: robust z-score within each calendar month (seasonality-adjusted)
    anomalies = []
    by_month = {}
    for r in daily:
        by_month.setdefault(r["date"].month, []).append(r)
    for month_rows in by_month.values():
        values = np.array([r["mean"] for r in month_rows], dtype=float)
        if values.size < 20:
            continue
        median = float(np.median(values))
        mad = float(np.median(np.abs(values - median)))
        if mad == 0:
            continue
        for r, v in zip(month_rows, values):
            z = 0.6745 * (v - median) / mad
            if z > 3.5:
                anomalies.append({"date": r["date"], "value": num(v), "expected": num(median), "z": num(z, 1),
                                  "stations": r["n"]})
    anomalies.sort(key=lambda a: (-a["z"], a["date"]))
    if anomalies:
        top = anomalies[0]
        found.append({
            "id": "anomalies", "kind": "anomaly", "severity": "warning",
            "title": f"{len(anomalies)} unusually high {label} day{'s' if len(anomalies) != 1 else ''}",
            "detail": f"The largest was {top['date']:%d %b %Y}: network mean {_fmt(top['value'], metric)} against a typical "
                      f"{_fmt(top['expected'], metric)} for that month.",
            "method": "Robust z-score (median and MAD) of the daily network mean, computed within each calendar month; "
                      "days with z > 3.5 are flagged (Iglewicz–Hoaglin).",
        })

    # 9. Data completeness caveat
    total_rows = qs.count()
    if total_rows:
        completeness = 100 * n_total / total_rows
        if completeness < 70:
            found.append({
                "id": "completeness", "kind": "data", "severity": "info",
                "title": f"{label} was recorded on {completeness:.0f}% of station-days",
                "detail": f"{n_total:,} of {total_rows:,} station-days in the selection have a value for {label}; "
                          "gaps are excluded, not filled, so results reflect the days that were measured.",
                "method": "Station-days with a value / all station-days in the selection.",
            })

    return {"metric": metric, "insights": found, "anomalies": anomalies[:50], "episodes": episodes[:20]}


# ---------------------------------------------------------------- export

EXPORT_FIELDS = [
    ("date", "date"), ("state", "station__district__state__name"), ("district", "station__district__name"),
    ("station", "station__name"),
    *[(f"{key} ({METRICS[key]['unit']})", key) for key in POLLUTANTS],
    *[(f"{key} ({WEATHER_META[key]['unit']})", key) for key in WEATHER],
    ("aqi", "aqi"), ("aqi_category", "aqi_category"), ("dominant_pollutant", "dominant_pollutant"),
]
EXPORT_MAX_ROWS = 25000


def export_rows(filters):
    qs = filtered_queryset(filters).filter(HAS_DATA).order_by("date", "station__name")
    return qs, [source for _, source in EXPORT_FIELDS], [header for header, _ in EXPORT_FIELDS]
