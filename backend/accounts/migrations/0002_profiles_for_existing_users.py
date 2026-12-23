from django.conf import settings
from django.db import migrations


def create_profiles(apps, schema_editor):
    """Existing superusers/staff become Administrators; every other existing
    account becomes a Ministry Viewer with data export off (least privilege)."""
    User = apps.get_model(*settings.AUTH_USER_MODEL.split("."))
    AccountProfile = apps.get_model("accounts", "AccountProfile")
    have = set(AccountProfile.objects.values_list("user_id", flat=True))
    AccountProfile.objects.bulk_create([
        AccountProfile(user_id=user.id, role="admin" if (user.is_superuser or user.is_staff) else "viewer")
        for user in User.objects.exclude(id__in=have)
    ])
    # Django's flags follow the role from now on
    admins = AccountProfile.objects.filter(role="admin").values_list("user_id", flat=True)
    User.objects.filter(id__in=list(admins)).update(is_staff=True, is_superuser=True)


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0001_initial"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [migrations.RunPython(create_profiles, migrations.RunPython.noop)]
