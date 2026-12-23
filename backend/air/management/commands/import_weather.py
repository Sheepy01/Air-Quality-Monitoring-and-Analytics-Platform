"""
Backfill station meteorology (AT, RH, WS) into existing AirQualityData rows
from the raw CPCB daily CSV/XLSX exports, without re-importing pollutants.

Rainfall is deliberately skipped: the daily exports' RF / TOT-RF columns are
inconsistent between stations (rates vs. totals, implausible maxima).
"""
import math
import os

import pandas as pd
from django.core.management.base import BaseCommand
from django.db import transaction

from air.models import AirQualityData, Station

from .import_air_data import BASE_PATH

COLUMNS = {
    "temperature": "AT (°C)",
    "humidity": "RH (%)",
    "wind_speed": "WS (m/s)",
}


def clean(value):
    try:
        value = float(value)
    except (TypeError, ValueError):
        return None
    return None if math.isnan(value) else value


class Command(BaseCommand):
    help = "Backfill temperature, humidity and wind speed from the raw station files."

    def add_arguments(self, parser):
        parser.add_argument("--path", default=BASE_PATH)

    def handle(self, *args, path, **options):
        stations = {s.name: s.id for s in Station.objects.all()}
        updated = 0

        for district_name in sorted(os.listdir(path)):
            district_path = os.path.join(path, district_name)
            if not os.path.isdir(district_path):
                continue
            for station_name in sorted(os.listdir(district_path)):
                station_path = os.path.join(district_path, station_name)
                station_id = stations.get(station_name)
                if not os.path.isdir(station_path) or station_id is None:
                    continue

                frames = []
                for file in os.listdir(station_path):
                    file_path = os.path.join(station_path, file)
                    if file.lower().endswith(".csv"):
                        frames.append(pd.read_csv(file_path))
                    elif file.lower().endswith(".xlsx"):
                        frames.append(pd.read_excel(file_path))
                if not frames:
                    continue

                df = pd.concat(frames, ignore_index=True)
                df["date"] = pd.to_datetime(df["Timestamp"], errors="coerce", format="mixed").dt.date
                df = df.dropna(subset=["date"]).drop_duplicates("date", keep="last")
                by_date = {
                    row["date"]: {field: clean(row.get(col)) for field, col in COLUMNS.items()}
                    for _, row in df.iterrows()
                }

                rows = list(AirQualityData.objects.filter(station_id=station_id).only("id", "date", *COLUMNS))
                changed = []
                for record in rows:
                    values = by_date.get(record.date)
                    if not values:
                        continue
                    for field, value in values.items():
                        setattr(record, field, value)
                    changed.append(record)

                with transaction.atomic():
                    AirQualityData.objects.bulk_update(changed, list(COLUMNS), batch_size=2000)
                updated += len(changed)
                self.stdout.write(f"{station_name}: {len(changed)} days")

        self.stdout.write(self.style.SUCCESS(f"Updated {updated} rows"))
