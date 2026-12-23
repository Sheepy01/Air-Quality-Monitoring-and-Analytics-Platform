"""
Roles and the capabilities the API checks.

A user's role is stored on their AccountProfile and read from the database on
every request, so nothing the browser sends (local storage, URL parameters,
request bodies) can change what a user is allowed to do.

    Capability        Administrator   Ministry Viewer
    view_analytics    yes             yes
    export_data       yes             only if the administrator enables it
    use_chatbot       yes             unless the administrator disables it
    manage_users      yes             no
    admin_site        yes             no   (Django admin: datasets, stations)
"""
from django.db import models


class Role(models.TextChoices):
    ADMIN = "admin", "Administrator"
    VIEWER = "viewer", "Ministry Viewer"


VIEW_ANALYTICS = "view_analytics"
EXPORT_DATA = "export_data"
USE_CHATBOT = "use_chatbot"
MANAGE_USERS = "manage_users"
ADMIN_SITE = "admin_site"

CAPABILITIES = (VIEW_ANALYTICS, EXPORT_DATA, USE_CHATBOT, MANAGE_USERS, ADMIN_SITE)

# Shown to a signed-in user who reaches something their account doesn't include
DENIED_MESSAGES = {
    VIEW_ANALYTICS: "Your account does not include the analytics dashboard.",
    EXPORT_DATA: "Data export is not enabled for your account. Ask the platform administrator.",
    USE_CHATBOT: "AirBot is not enabled for your account. Ask the platform administrator.",
    MANAGE_USERS: "Only administrators can manage user accounts.",
    ADMIN_SITE: "Only administrators can open platform administration.",
}
