"""
Data corrections:

1. The three "- MPCB" stations (Maharashtra Pollution Control Board: MIDC
   Chikalthana, More Chowk Waluj, Rachnakar Colony) are in Aurangabad,
   Maharashtra, but the importer filed them under Aurangabad, Bihar. Move them
   to a separate "Aurangabad (MH)" district in Maharashtra so Bihar's
   Aurangabad figures only include the Bihar (BSPCB) station.

2. Load town-level coordinates for each district from
   air/data/district_locations.json (OpenStreetMap Nominatim).

Both steps are idempotent and do nothing on an empty database.
"""
import json
from pathlib import Path

from django.db import migrations

LOCATIONS_FILE = Path(__file__).resolve().parent.parent / "data" / "district_locations.json"

MH_STATE = "Maharashtra"
MH_DISTRICT = "Aurangabad (MH)"


def move_mpcb_stations(apps, schema_editor):
    Country = apps.get_model("air", "Country")
    State = apps.get_model("air", "State")
    District = apps.get_model("air", "District")
    Station = apps.get_model("air", "Station")

    mpcb = Station.objects.filter(name__endswith="- MPCB")
    if not mpcb.exists():
        return

    country, _ = Country.objects.get_or_create(name="India")
    state, _ = State.objects.get_or_create(name=MH_STATE, country=country)
    district, _ = District.objects.get_or_create(name=MH_DISTRICT, state=state)
    mpcb.update(district=district)


def load_locations(apps, schema_editor):
    District = apps.get_model("air", "District")
    payload = json.loads(LOCATIONS_FILE.read_text(encoding="utf-8"))

    for name, loc in payload["districts"].items():
        if not loc:
            continue
        District.objects.filter(name=name).update(
            latitude=loc["latitude"],
            longitude=loc["longitude"],
            location_source=f"OpenStreetMap {loc['osm_id']} (town centre)",
        )


class Migration(migrations.Migration):

    dependencies = [
        ("air", "0007_district_location_and_weather"),
    ]

    operations = [
        migrations.RunPython(move_mpcb_stations, migrations.RunPython.noop),
        migrations.RunPython(load_locations, migrations.RunPython.noop),
    ]
