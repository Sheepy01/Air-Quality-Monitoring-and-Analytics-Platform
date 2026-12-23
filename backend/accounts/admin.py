from django.contrib import admin
from django.contrib.auth import get_user_model
from django.contrib.auth.admin import UserAdmin

from .models import AccountProfile, LoginAttempt

User = get_user_model()


class AccountProfileInline(admin.StackedInline):
    model = AccountProfile
    fk_name = "user"
    can_delete = False
    fields = ("role", "full_name", "organisation", "can_export", "can_use_chatbot", "must_change_password", "created_by")
    readonly_fields = ("created_by",)


class PlatformUserAdmin(UserAdmin):
    """Staff and superuser flags follow the platform role, so they are read-only here."""

    inlines = [AccountProfileInline]
    list_display = ("username", "email", "role", "is_active", "last_login", "date_joined")
    list_filter = ("profile__role", "is_active")
    readonly_fields = ("is_staff", "is_superuser", "last_login", "date_joined")

    @admin.display(description="Role", ordering="profile__role")
    def role(self, obj):
        return obj.profile.get_role_display() if hasattr(obj, "profile") else "—"


admin.site.unregister(User)
admin.site.register(User, PlatformUserAdmin)


@admin.register(LoginAttempt)
class LoginAttemptAdmin(admin.ModelAdmin):
    list_display = ("created_at", "username", "ip_address", "success")
    list_filter = ("success",)
    search_fields = ("username", "ip_address")
    readonly_fields = ("created_at", "username", "ip_address", "success")

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False


admin.site.site_header = "Bihar Air Quality · Administration"
admin.site.site_title = "Bihar Air Quality administration"
admin.site.index_title = "Datasets, stations and accounts"
admin.site.site_url = "/dashboard"
