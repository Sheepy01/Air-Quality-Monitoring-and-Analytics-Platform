"""
CPCB National Air Quality Index (AQI) calculation.

Source: CPCB, "National Air Quality Index" (2014), Table 2 breakpoints.

The dataset holds 24-hour (daily) averages, so only pollutants whose CPCB
breakpoints are defined on a 24-hour basis are used: PM2.5, PM10, NO2, SO2
and NH3. CO and O3 breakpoints are defined on 8-hour maxima, which daily
averages cannot provide, so they are reported as concentrations but are not
used for AQI (a daily mean would understate their sub-index).

Each band is written as (lower concentration, upper concentration, lower
index, upper index). A concentration belongs to the first band whose upper
bound it does not exceed, so values between CPCB's printed integer bounds
(e.g. PM2.5 = 30.4) are interpolated instead of being dropped, and values
above the top band are capped at an index of 500.
"""

BREAKPOINTS = {
    "pm25": [
        (0, 30, 0, 50),
        (30, 60, 50, 100),
        (60, 90, 100, 200),
        (90, 120, 200, 300),
        (120, 250, 300, 400),
        (250, 500, 400, 500),
    ],
    "pm10": [
        (0, 50, 0, 50),
        (50, 100, 50, 100),
        (100, 250, 100, 200),
        (250, 350, 200, 300),
        (350, 430, 300, 400),
        (430, 600, 400, 500),
    ],
    "no2": [
        (0, 40, 0, 50),
        (40, 80, 50, 100),
        (80, 180, 100, 200),
        (180, 280, 200, 300),
        (280, 400, 300, 400),
        (400, 1000, 400, 500),
    ],
    "so2": [
        (0, 40, 0, 50),
        (40, 80, 50, 100),
        (80, 380, 100, 200),
        (380, 800, 200, 300),
        (800, 1600, 300, 400),
        (1600, 2400, 400, 500),
    ],
    "nh3": [
        (0, 200, 0, 50),
        (200, 400, 50, 100),
        (400, 800, 100, 200),
        (800, 1200, 200, 300),
        (1200, 1800, 300, 400),
        (1800, 2400, 400, 500),
    ],
}

PARTICULATE = ("pm25", "pm10")

# CPCB: an AQI needs at least 3 pollutants, one of which is PM2.5 or PM10
CPCB_MIN_POLLUTANTS = 3

CATEGORIES = [
    # (upper AQI bound, category, colour name)
    (50, "Good", "Green"),
    (100, "Satisfactory", "LightGreen"),
    (200, "Moderate", "Yellow"),
    (300, "Poor", "Orange"),
    (400, "Very Poor", "Red"),
    (float("inf"), "Severe", "Maroon"),
]

CATEGORY_ORDER = [name for _, name, _ in CATEGORIES]


def categorize(aqi):
    """Return (category, colour) for an AQI value."""
    for upper, category, color in CATEGORIES:
        if aqi <= upper:
            return category, color
    return "Severe", "Maroon"


# ---------- Sub Index Calculator ----------
def calculate_sub_index(cp, breakpoints):
    if cp is None:
        return None
    try:
        cp = float(cp)
    except (TypeError, ValueError):
        return None
    if cp != cp or cp < 0:  # NaN or negative reading
        return None

    for bp_low, bp_high, i_low, i_high in breakpoints:
        if cp <= bp_high:
            return ((i_high - i_low) / (bp_high - bp_low)) * (cp - bp_low) + i_low

    # Above the top band: the index scale ends at 500
    return 500.0


# ---------- Overall AQI Calculator ----------
def calculate_overall_aqi(record, min_pollutants=1):
    """
    Return (aqi, category, colour, dominant_pollutant) for an object with
    pollutant attributes.

    min_pollutants=1 keeps the single-pollutant behaviour the chatbot relies on
    (it passes one averaged pollutant). Stored daily AQI uses the CPCB rule via
    calculate_aqi_from_values (min 3 pollutants, one of them particulate).
    """
    sub_indices = {}

    for pollutant, ranges in BREAKPOINTS.items():
        value = getattr(record, pollutant, None)
        sub_aqi = calculate_sub_index(value, ranges)
        if sub_aqi is not None:
            sub_indices[pollutant] = round(sub_aqi)

    if len(sub_indices) < max(min_pollutants, 1):
        return None, "Unknown", None, None

    if min_pollutants >= CPCB_MIN_POLLUTANTS and not any(p in sub_indices for p in PARTICULATE):
        return None, "Unknown", None, None

    # Worst pollutant decides AQI
    dominant_pollutant = max(sub_indices, key=sub_indices.get)
    final_aqi = sub_indices[dominant_pollutant]
    category, color = categorize(final_aqi)

    return final_aqi, category, color, dominant_pollutant


def calculate_aqi_from_values(pm25=None, pm10=None, no2=None, so2=None, o3=None, co=None, nh3=None,
                              min_pollutants=CPCB_MIN_POLLUTANTS):

    class TempRecord:
        pass

    temp = TempRecord()
    temp.pm25 = pm25
    temp.pm10 = pm10
    temp.no2 = no2
    temp.so2 = so2
    temp.o3 = o3
    temp.co = co
    temp.nh3 = nh3

    return calculate_overall_aqi(temp, min_pollutants=min_pollutants)
