import os
from pathlib import Path

import dj_database_url
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / '.env')

SECRET_KEY = os.environ.get('DJANGO_SECRET_KEY', 'django-insecure-dev-only-key-change-in-production')
DEBUG = os.environ.get('DJANGO_DEBUG', '0') == '1'

ALLOWED_HOSTS = os.environ.get(
    'DJANGO_ALLOWED_HOSTS',
    'localhost,127.0.0.1,staylorabackend.va7.dev,stayoraapp.va7.dev,stayora.va7.dev',
).split(',')

INSTALLED_APPS = [
    'unfold',
    'unfold.contrib.forms',
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'rest_framework',
    'rest_framework_simplejwt',
    'rest_framework_simplejwt.token_blacklist',
    'django_filters',
    'corsheaders',
    'accounts',
    'pgs',
    'residents',
    'attendance',
    'meals',
    'inventory',
    'analytics_app',
    'billing',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
    'billing.middleware.SubscriptionFeatureMiddleware',
]

ROOT_URLCONF = 'core.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [BASE_DIR / 'templates'],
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

WSGI_APPLICATION = 'core.wsgi.application'

DATABASES = {
    'default': dj_database_url.config(
        default=f"sqlite:///{BASE_DIR / 'db.sqlite3'}",
        conn_max_age=600,
        conn_health_checks=True,
    )
}

REDIS_URL = os.environ.get('REDIS_URL', None)
# apitxt.com transactional SMS: used to send phone-OTP codes at signup.
# Kept server-side only; the browser never sees this key.
SMS_API_KEY = os.environ.get('SMS_API_KEY', '')
if REDIS_URL:
    CACHES = {
        "default": {
            "BACKEND": "django_redis.cache.RedisCache",
            "LOCATION": REDIS_URL,
            "OPTIONS": {
                "CLIENT_CLASS": "django_redis.client.DefaultClient",
            }
        }
    }
else:
    CACHES = {
        'default': {
            'BACKEND': 'django.core.cache.backends.locmem.LocMemCache',
            'LOCATION': 'unique-snowflake',
        }
    }

AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

STATIC_URL = 'static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
STATICFILES_DIRS = [BASE_DIR / 'static']
MEDIA_URL = os.environ.get('MEDIA_URL', '/media/')
# Resident face photos + other uploads land here. Defaults to a local folder;
# in production point MEDIA_ROOT at a persistent-disk mount path, otherwise
# Render's ephemeral disk wipes uploads on every redeploy.
MEDIA_ROOT = os.environ.get('MEDIA_ROOT', str(BASE_DIR / 'media'))

# WhiteNoise serves collected static from the app itself, so Render needs no
# separate CDN/`collectstatic` host. The compressed+manifest storage also
# fingerprints files so they can be cached aggressively.
STORAGES = {
    "default": {
        "BACKEND": "django.core.files.storage.FileSystemStorage",
    },
    "staticfiles": {
        "BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage",
    },
}

# HTTPS/security hardening. Only active when DEBUG is off, so the local dev
# server keeps working over plain http://localhost.
if not DEBUG:
    # Render terminates TLS at its own proxy and forwards the original scheme
    # in this header: without it Django never knows the request was HTTPS.
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
    SECURE_SSL_REDIRECT = os.environ.get('DJANGO_SECURE_SSL_REDIRECT', '1') == '1'
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_CONTENT_TYPE_NOSNIFF = True
    SECURE_REFERRER_POLICY = 'same-origin'
    X_FRAME_OPTIONS = 'DENY'
    # 1 year. Start low (or 0) until you are certain every asset is served
    # over HTTPS, then raise it.
    SECURE_HSTS_SECONDS = int(os.environ.get('DJANGO_SECURE_HSTS_SECONDS', '31536000'))
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True


CORS_ALLOW_ALL_ORIGINS = False
CORS_ALLOWED_ORIGINS = os.environ.get(
    'CORS_ALLOWED_ORIGINS',
    'http://localhost:5173,http://localhost:80,https://stayoraapp.va7.dev,https://stayora.va7.dev',
).split(',')

# Needed for Django admin + any form POSTs served over HTTPS on the custom domains.
CSRF_TRUSTED_ORIGINS = os.environ.get(
    'CSRF_TRUSTED_ORIGINS',
    'https://stayora.va7.dev,https://stayoraapp.va7.dev,https://staylorabackend.va7.dev,http://localhost:5173',
).split(',')

# ── Razorpay (Standard Checkout) ─────────────────────────────────────────────
# Secrets are read from env only. KEY_SECRET must never be exposed to the
# browser: the frontend gets the key id via VITE_RAZORPAY_KEY_ID.
RAZORPAY_KEY_ID = os.environ.get('RAZORPAY_KEY_ID', '')
RAZORPAY_KEY_SECRET = os.environ.get('RAZORPAY_KEY_SECRET', '')
RAZORPAY_CURRENCY = os.environ.get('RAZORPAY_CURRENCY', 'INR')

AUTH_USER_MODEL = 'accounts.User'

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticated',
    ),
    'EXCEPTION_HANDLER': 'core.utils.custom_exception_handler',
    'DEFAULT_THROTTLE_CLASSES': [
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
    ],
    'DEFAULT_THROTTLE_RATES': {
        'anon': '30/minute',
        'user': '60/minute',
    },
}

from datetime import timedelta

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=30),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=3),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'ALGORITHM': 'HS256',
}

LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'formatters': {
        'verbose': {
            'format': '{levelname} {asctime} {module} {message}',
            'style': '{',
        },
    },
    'handlers': {
        'console': {
            'class': 'logging.StreamHandler',
            'formatter': 'verbose',
        },
    },
    'root': {
        'handlers': ['console'],
        'level': os.environ.get('DJANGO_LOG_LEVEL', 'WARNING'),
    },
    'loggers': {
        'django': {
            'handlers': ['console'],
            'level': os.environ.get('DJANGO_LOG_LEVEL', 'WARNING'),
            'propagate': False,
        },
    },
}


# Where the SPA lives (used for links the backend renders, e.g. the admin
# logo). Overridable: FRONTEND_URL is already part of the deploy config.
FRONTEND_URL = os.environ.get('FRONTEND_URL', 'https://stayoraapp.va7.dev').rstrip('/')

# Unfold Admin Theme
UNFOLD = {
    "SITE_TITLE": "Stayora Admin",
    "SITE_HEADER": "Stayora",
    "SITE_SYMBOL": "home",
    "SITE_LOGO": lambda request: f"{FRONTEND_URL}/logo.png",
    "THEME": "light",
    "SHOW_HISTORY": True,
    "SHOW_VIEW_ON_SITE": False,
    "SIDEBAR": {
        "show_search": True,
        "show_all_applications": False,
        "navigation": [
            {
                "title": "Accounts",
                "separator": True,
                "collapsible": True,
                "items": [
                    {"title": "Users", "icon": "person", "link": "/admin/accounts/user/"},
                ],
            },
            {
                "title": "PG Management",
                "separator": True,
                "collapsible": True,
                "items": [
                    {"title": "PGs", "icon": "home", "link": "/admin/pgs/pg/"},
                    {"title": "Rooms", "icon": "door_front", "link": "/admin/pgs/room/"},
                    {"title": "Residents", "icon": "group", "link": "/admin/residents/resident/"},
                ],
            },
            {
                "title": "Operations",
                "separator": True,
                "collapsible": True,
                "items": [
                    {"title": "Attendance", "icon": "check_circle", "link": "/admin/attendance/attendance/"},
                    {"title": "Face Scans", "icon": "face", "link": "/admin/attendance/facescanlog/"},
                    {"title": "Meals", "icon": "restaurant", "link": "/admin/meals/meal/"},
                    {"title": "Menus", "icon": "menu_book", "link": "/admin/meals/menu/"},
                ],
            },
            {
                "title": "Inventory",
                "separator": True,
                "collapsible": True,
                "items": [
                    {"title": "Items", "icon": "inventory_2", "link": "/admin/inventory/inventoryitem/"},
                    {"title": "Consumption Rules", "icon": "rule", "link": "/admin/inventory/consumptionrule/"},
                ],
            },
            {
                "title": "Analytics & Billing",
                "separator": True,
                "collapsible": True,
                "items": [
                    {"title": "Analytics Logs", "icon": "bar_chart", "link": "/admin/analytics_app/mealanalyticslog/"},
                    {"title": "Subscriptions", "icon": "payments", "link": "/admin/billing/subscription/"},
                ],
            },
        ],
    },
}
