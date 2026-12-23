"""
Django settings for the Air Quality platform.

Every value that differs between local development and production is read from
the environment. Local defaults match docker-compose.yml, so `docker compose up`
works with no .env file. In production (Vercel) set at least:

    DJANGO_SECRET_KEY, DJANGO_DEBUG=false, DATABASE_URL,
    DJANGO_ALLOWED_HOSTS, CORS_ALLOWED_ORIGINS / CSRF_TRUSTED_ORIGINS

Authentication is Django's server-side session (httpOnly cookie) with CSRF
protection; roles and permissions live in the `accounts` app.
"""

from pathlib import Path
import os
from urllib.parse import urlparse, unquote, parse_qs

BASE_DIR = Path(__file__).resolve().parent.parent


def env_bool(name, default=False):
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in ("1", "true", "yes", "on")


def env_list(name, default=""):
    return [item.strip() for item in os.getenv(name, default).split(",") if item.strip()]


# ---------------------------------------------------------------- security
DEBUG = env_bool("DJANGO_DEBUG", True)

SECRET_KEY = os.getenv("DJANGO_SECRET_KEY")
if not SECRET_KEY:
    if not DEBUG:
        raise RuntimeError("DJANGO_SECRET_KEY must be set when DJANGO_DEBUG is false")
    # Development-only key; never used once DJANGO_DEBUG=false
    SECRET_KEY = "django-insecure-local-development-key-do-not-use-in-production"

ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1,0.0.0.0")
CSRF_TRUSTED_ORIGINS = env_list("CSRF_TRUSTED_ORIGINS")

# Vercel system variables: this deployment's hostname, its branch alias and the
# production domain. Hostnames only (no scheme); trusted for Host and CSRF checks.
for _var in ("VERCEL_URL", "VERCEL_BRANCH_URL", "VERCEL_PROJECT_PRODUCTION_URL"):
    _host = os.getenv(_var)
    if _host and _host not in ALLOWED_HOSTS:
        ALLOWED_HOSTS.append(_host)
        CSRF_TRUSTED_ORIGINS.append(f"https://{_host}")

if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_CONTENT_TYPE_NOSNIFF = True
    # vercel.app is a shared parent domain: no includeSubDomains / preload
    SECURE_HSTS_SECONDS = 60 * 60 * 24 * 365

# Sessions: server-side (database), httpOnly cookie, same-site only. A session
# lasts one working day from sign-in; signing out deletes it immediately.
SESSION_ENGINE = "django.contrib.sessions.backends.db"
SESSION_COOKIE_AGE = int(os.getenv("SESSION_HOURS", "8")) * 60 * 60
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
# The SPA reads the CSRF token from this cookie and echoes it in X-CSRFToken
CSRF_COOKIE_HTTPONLY = False
CSRF_COOKIE_SAMESITE = "Lax"
CSRF_FAILURE_VIEW = "accounts.csrf.csrf_failure"
X_FRAME_OPTIONS = "DENY"

# Sign-in lockout (accounts/services.py), counted in the database
ACCOUNTS_LOCKOUT_FAILURES = int(os.getenv("ACCOUNTS_LOCKOUT_FAILURES", "5"))
ACCOUNTS_LOCKOUT_IP_FAILURES = int(os.getenv("ACCOUNTS_LOCKOUT_IP_FAILURES", "20"))
ACCOUNTS_LOCKOUT_MINUTES = int(os.getenv("ACCOUNTS_LOCKOUT_MINUTES", "15"))


# ---------------------------------------------------------------- apps
INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'rest_framework',
    'accounts',
    'air',
    'corsheaders',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    "corsheaders.middleware.CorsMiddleware",
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

# Only needed when the frontend is served from a different origin than the API
# (local Vite dev server). In production both share one Vercel domain.
CORS_ALLOWED_ORIGINS = env_list(
    "CORS_ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
)

# Session cookies are sent when the dev frontend calls the API cross-origin
CORS_ALLOW_CREDENTIALS = True

APPEND_SLASH = True

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'


# ---------------------------------------------------------------- database
def database_from_url(url):
    """Parse postgres://user:pass@host:port/name?sslmode=require (or mysql://)."""
    parsed = urlparse(url)
    engines = {
        "postgres": "django.db.backends.postgresql",
        "postgresql": "django.db.backends.postgresql",
        "mysql": "django.db.backends.mysql",
    }
    engine = engines.get(parsed.scheme)
    if engine is None:
        raise RuntimeError(f"Unsupported DATABASE_URL scheme: {parsed.scheme}")

    config = {
        "ENGINE": engine,
        "NAME": unquote(parsed.path.lstrip("/")),
        "USER": unquote(parsed.username or ""),
        "PASSWORD": unquote(parsed.password or ""),
        "HOST": parsed.hostname or "",
        "PORT": str(parsed.port or ""),
        # Serverless functions are short-lived: don't hold connections open
        "CONN_MAX_AGE": int(os.getenv("DB_CONN_MAX_AGE", "0")),
    }
    options = {key: values[-1] for key, values in parse_qs(parsed.query).items()}
    if engine.endswith("postgresql"):
        # Neon/Supabase poolers reject the channel_binding hint psycopg doesn't need
        options.pop("channel_binding", None)
        options.setdefault("sslmode", "require")
        # Transaction-mode poolers (PgBouncer, Neon "-pooler" hosts) can't keep
        # server-side cursors open between statements
        if "pooler" in (parsed.hostname or "") or env_bool("DB_TRANSACTION_POOLER"):
            config["DISABLE_SERVER_SIDE_CURSORS"] = True
    if options:
        config["OPTIONS"] = options
    return config


if os.getenv("DATABASE_URL"):
    DATABASES = {"default": database_from_url(os.environ["DATABASE_URL"])}
else:
    # Local docker-compose MySQL
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.mysql',
            'NAME': os.getenv("DB_NAME", "air_quality_db"),
            'USER': os.getenv("DB_USER", "root"),
            'PASSWORD': os.getenv("DB_PASSWORD", ""),
            'HOST': os.getenv("DB_HOST", "127.0.0.1"),
            'PORT': os.getenv("DB_PORT", "3306"),
        }
    }

# Matches migration 0006 (AutoField primary keys)
DEFAULT_AUTO_FIELD = "django.db.models.AutoField"


# ---------------------------------------------------------------- auth
# Passwords are stored as salted PBKDF2-SHA256 hashes (Django's default hasher)
AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator', 'OPTIONS': {'min_length': 10}},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]


# ---------------------------------------------------------------- i18n
LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True


# ---------------------------------------------------------------- static
STATIC_URL = 'static/'
STATIC_ROOT = BASE_DIR / "staticfiles"


# ---------------------------------------------------------------- cache
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
    }
}


# ---------------------------------------------------------------- DRF
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'accounts.authentication.SessionAuthentication',
    ),
    # Default-deny: a view that names no permission still requires a signed-in
    # account. Public endpoints opt out explicitly (sign-in, public summary).
    'DEFAULT_PERMISSION_CLASSES': (
        'accounts.permissions.CanViewAnalytics',
    ),
    'EXCEPTION_HANDLER': 'accounts.exceptions.api_exception_handler',
    'DEFAULT_THROTTLE_CLASSES': [
        'rest_framework.throttling.UserRateThrottle',
        'rest_framework.throttling.AnonRateThrottle',
    ],
    'DEFAULT_THROTTLE_RATES': {
        'user': '50/minute',
        'anon': '20/minute',
        # The analytics pages issue several read-only requests per filter change
        'analytics': '600/minute',
    }
}
