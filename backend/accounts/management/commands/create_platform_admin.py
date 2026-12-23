"""
Create (or promote) a platform administrator.

The password never appears on the command line or in the repository. It is
taken, in order of preference, from:

    1. the environment variable named by --password-env (default PLATFORM_ADMIN_PASSWORD)
    2. an interactive prompt (typed twice, not echoed)
    3. --generate: a strong random password, written to --credentials-file
       (or printed once if no file is given) and marked temporary

Examples:
    PLATFORM_ADMIN_PASSWORD=... python manage.py create_platform_admin --username aq_admin
    python manage.py create_platform_admin --username aq_admin --generate --credentials-file ~/aq_admin.txt
    python manage.py create_platform_admin --username someone --promote
"""
import getpass
import os
import re
import sys
from pathlib import Path

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from accounts.roles import Role
from accounts.serializers import USERNAME_PATTERN
from accounts.services import generate_password, profile_for


class Command(BaseCommand):
    help = "Create the platform administrator account (password from the environment, a prompt, or generated)."

    def add_arguments(self, parser):
        parser.add_argument("--username", required=True)
        parser.add_argument("--email", default="")
        parser.add_argument("--full-name", default="")
        parser.add_argument("--organisation", default="")
        parser.add_argument("--password-env", default="PLATFORM_ADMIN_PASSWORD")
        parser.add_argument("--generate", action="store_true", help="Generate a temporary password.")
        parser.add_argument("--credentials-file", help="Where to write a generated password (created with owner-only access).")
        parser.add_argument(
            "--require-change", action="store_true",
            help="Make the administrator choose a new password at first sign-in (always on with --generate).",
        )
        parser.add_argument("--promote", action="store_true", help="Make an existing account an administrator.")

    def handle(self, *args, **options):
        User = get_user_model()
        username = options["username"].strip()
        if not re.match(USERNAME_PATTERN, username):
            raise CommandError("Username must be 3–150 characters: letters, digits and . _ @ + -")
        existing = User.objects.filter(username__iexact=username).first()

        if existing and not options["promote"]:
            raise CommandError(f"An account named '{existing.username}' exists. Use --promote to make it an administrator.")
        if options["promote"] and not existing:
            raise CommandError(f"No account named '{username}' to promote.")

        user = existing or User(username=username, email=options["email"])
        password, generated = self._password(options, user, required=existing is None)

        with transaction.atomic():
            if password:
                user.set_password(password)
            if options["email"]:
                user.email = options["email"]
            user.is_active = True
            user.save()
            profile = profile_for(user)
            profile.role = Role.ADMIN
            if options["full_name"]:
                profile.full_name = options["full_name"]
            if options["organisation"]:
                profile.organisation = options["organisation"]
            if password:
                profile.must_change_password = generated or options["require_change"]
            profile.save()

        action = "promoted to administrator" if existing else "created as administrator"
        self.stdout.write(self.style.SUCCESS(f"Account '{user.username}' {action}."))
        if generated:
            self._deliver(user.username, password, options["credentials_file"])

    def _password(self, options, user, required):
        from_env = os.environ.get(options["password_env"])
        if options["generate"]:
            return generate_password(), True
        if from_env:
            password = from_env
        elif sys.stdin.isatty():
            password = getpass.getpass("Password: ")
            if password != getpass.getpass("Password (again): "):
                raise CommandError("Passwords don't match.")
        elif required:
            raise CommandError(f"Set {options['password_env']}, run interactively, or pass --generate.")
        else:
            return None, False
        try:
            validate_password(password, user)
        except ValidationError as exc:
            raise CommandError(" ".join(exc.messages))
        return password, False

    def _deliver(self, username, password, path):
        if path:
            target = Path(path).expanduser()
            target.parent.mkdir(parents=True, exist_ok=True)
            fd = os.open(target, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
            with os.fdopen(fd, "w", encoding="utf-8") as fh:
                fh.write(f"username: {username}\ntemporary password: {password}\n")
            self.stdout.write(f"Temporary password written to {target}. It must be changed at first sign-in.")
        else:
            self.stdout.write(f"Temporary password (shown once, must be changed at first sign-in): {password}")
