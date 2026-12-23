from django.contrib.auth import get_user_model
from django.db.models.signals import post_save, pre_save
from django.dispatch import receiver

from .models import AccountProfile
from .roles import Role

User = get_user_model()


@receiver(post_save, sender=User)
def create_profile(sender, instance, created, raw=False, **kwargs):
    """Every new account gets a profile: `createsuperuser` makes an administrator,
    anything else a Ministry Viewer with export off."""
    if created and not raw:
        AccountProfile.objects.get_or_create(
            user=instance, defaults={"role": Role.ADMIN if instance.is_superuser else Role.VIEWER}
        )


@receiver(pre_save, sender=User)
def keep_flags_in_step(sender, instance, raw=False, update_fields=None, **kwargs):
    """Staff/superuser flags can't drift from the platform role, whatever saves the user."""
    if raw or instance.pk is None:
        return
    if update_fields is not None and not {"is_staff", "is_superuser"} & set(update_fields):
        return
    role = AccountProfile.objects.filter(user_id=instance.pk).values_list("role", flat=True).first()
    if role is not None:
        instance.is_staff = instance.is_superuser = role == Role.ADMIN
