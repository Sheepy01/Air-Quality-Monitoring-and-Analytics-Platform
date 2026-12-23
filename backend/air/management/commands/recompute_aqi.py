from collections import Counter

from django.core.management.base import BaseCommand
from django.db import transaction

from air.aqi_utils import calculate_aqi_from_values
from air.models import AirQualityData

FIELDS = ["aqi", "aqi_category", "aqi_color", "dominant_pollutant"]


class Command(BaseCommand):
    help = "Recompute stored daily AQI, category, colour and dominant pollutant (CPCB method)."

    def add_arguments(self, parser):
        parser.add_argument("--batch-size", type=int, default=2000)

    def handle(self, *args, batch_size, **options):
        before = Counter(AirQualityData.objects.values_list("aqi_category", flat=True))
        changed = 0
        batch = []

        rows = AirQualityData.objects.only(
            "id", "pm25", "pm10", "no2", "so2", "o3", "co", "nh3", *FIELDS
        ).order_by("id")

        with transaction.atomic():
            for row in rows.iterator(chunk_size=batch_size):
                aqi, category, color, dominant = calculate_aqi_from_values(
                    pm25=row.pm25, pm10=row.pm10, no2=row.no2, so2=row.so2,
                    o3=row.o3, co=row.co, nh3=row.nh3,
                )
                new = (aqi, category, color, dominant)
                old = (row.aqi, row.aqi_category, row.aqi_color, row.dominant_pollutant)
                if new != old:
                    row.aqi, row.aqi_category, row.aqi_color, row.dominant_pollutant = new
                    batch.append(row)
                    changed += 1
                if len(batch) >= batch_size:
                    AirQualityData.objects.bulk_update(batch, FIELDS)
                    batch = []
            if batch:
                AirQualityData.objects.bulk_update(batch, FIELDS)

        after = Counter(AirQualityData.objects.values_list("aqi_category", flat=True))
        self.stdout.write(f"Rows changed: {changed}")
        for category in sorted(set(before) | set(after), key=str):
            self.stdout.write(f"  {category!s:14} {before.get(category, 0):>7} -> {after.get(category, 0):>7}")
