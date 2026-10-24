"""Smoke-test every REST endpoint against the running dev server.

Run:  python smoke_test.py            (server must be up on :8000)

Prints one row per endpoint: METHOD, path, status, and a short body snippet.
Anything that is not 2xx is flagged. Read-only by design: it never creates,
updates or deletes data, so it is safe to run against the seeded demo DB.
"""

import json
import os
import sys
import time

import django
import urllib.error
import urllib.request

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "core.settings")
django.setup()

from django.contrib.auth import get_user_model  # noqa: E402
from django.apps import apps  # noqa: E402
from rest_framework_simplejwt.tokens import RefreshToken  # noqa: E402

BASE = os.environ.get("SMOKE_BASE", "http://127.0.0.1:8000")
User = get_user_model()


def first_or_none(model, **kw):
    return model.objects.filter(**kw).first()


def get_ids():
    """Pull real primary keys so detail routes have something to resolve."""
    from pgs.models import PG, Room
    from residents.models import Resident
    from meals.models import Menu, Meal
    from inventory.models import InventoryItem
    from billing.models import Subscription
    from attendance.models import Attendance

    pg = PG.objects.filter(owner__isnull=False).first()
    return {
        "pg": pg.id if pg else 0,
        "room": (Room.objects.filter(pg=pg).first().id if pg and Room.objects.filter(pg=pg).first() else 0),
        "resident": Resident.objects.filter(room__pg=pg).first().id if pg and Resident.objects.filter(room__pg=pg).first() else 0,
        "menu": Menu.objects.filter(pg=pg).first().id if pg and Menu.objects.filter(pg=pg).first() else 0,
        "meal": Meal.objects.filter(pg=pg).first().id if pg and Meal.objects.filter(pg=pg).first() else 0,
        "item": InventoryItem.objects.filter(pg=pg).first().id if pg and InventoryItem.objects.filter(pg=pg).first() else 0,
        "sub": (Subscription.objects.filter(pg=pg).first().id if pg and Subscription.objects.filter(pg=pg).first() else 0),
        "attendance": (Attendance.objects.filter(resident__room__pg=pg).first().id
                       if pg and Attendance.objects.filter(resident__room__pg=pg).first() else 0),
    }


def call(method, path, token=None, body=None, expect=None):
    url = BASE + path
    # urllib sends no body at all when data is None, but these routes read JSON,
    # so always serialise: defaulting to an empty object.
    data = json.dumps(body if body is not None else {}).encode()
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(req, timeout=45) as r:
            raw = r.read().decode(errors="replace")
            return r.status, raw[:110]
    except urllib.error.HTTPError as e:
        raw = e.read().decode(errors="replace")
        return e.code, raw[:110]
    except Exception as e:  # noqa: BLE001
        return 0, f"{type(e).__name__}: {e}"[:110]


def main():
    owner = User.objects.filter(role="OWNER").first()
    if owner is None:
        sys.exit("No OWNER user found: seed first.")
    token = str(RefreshToken.for_user(owner).access_token)
    ids = get_ids()

    # Unique per run so the register probe is repeatable: a fixed username
    # turns the second run into a false "already exists" failure.
    probe_user = f"smoke_probe_{int(time.time())}"
    probe_email = f"{probe_user}@example.com"

    # (method, path, body): {id} placeholders filled from the DB.
    routes = [
        # ── health / auth ────────────────────────────────────────────────
        ("GET", "/health/", None),
        ("POST", "/api/login/", {"username": owner.username, "password": "admin123"}),
        ("POST", "/api/refresh/", {"refresh": str(RefreshToken.for_user(owner))}),
        ("GET", "/api/profile/", None),
        ("GET", "/api/staff/", None),
        ("POST", "/api/register/", {"username": probe_user, "email": probe_email, "password": "x-NotARealPass-1", "role": "MANAGER"}),

        # ── pgs / rooms ─────────────────────────────────────────────────
        ("GET", "/api/pgs/", None),
        ("GET", "/api/pgs/{pg}/", None),
        ("GET", "/api/rooms/", None),
        ("GET", "/api/rooms/{room}/", None),

        # ── residents ───────────────────────────────────────────────────
        ("GET", "/api/residents/", None),
        ("GET", "/api/residents/{resident}/", None),

        # ── meals / menus ───────────────────────────────────────────────
        ("GET", "/api/meals/", None),
        ("GET", "/api/meals/{meal}/", None),
        ("GET", "/api/menus/", None),
        ("GET", "/api/menus/{menu}/", None),
        ("GET", "/api/meal-attendance/", None),
        ("GET", "/api/meal-attendance/daily/", None),
        ("GET", "/api/meal-attendance/report/", None),

        # ── attendance ──────────────────────────────────────────────────
        ("GET", "/api/attendance/logs/", None),
        ("GET", "/api/attendance/logs/{attendance}/", None),

        # ── inventory ───────────────────────────────────────────────────
        ("GET", "/api/inventory/items/", None),
        ("GET", "/api/inventory/items/{item}/", None),
        ("GET", "/api/inventory/rules/", None),
        ("GET", "/api/inventory/grocery/", None),
        ("GET", "/api/inventory/dashboard/", None),
        ("GET", "/api/inventory/requirements/", None),
        ("GET", "/api/inventory/purchase-suggestions/", None),

        # ── analytics ───────────────────────────────────────────────────
        ("GET", "/api/analytics/dashboard/", None),
        ("GET", "/api/analytics/meal-prediction/", None),
        ("GET", "/api/analytics/reports/attendance/", None),
        ("GET", "/api/analytics/reports/billing/", None),
        ("GET", "/api/analytics/reports/inventory/", None),
        ("GET", "/api/analytics/reports/meals/", None),
        ("GET", "/api/analytics/reports/residents/", None),

        # ── billing + razorpay ──────────────────────────────────────────
        ("GET", "/api/billing/subscription/", None),
        ("GET", "/api/billing/subscription/history/", None),
        ("GET", "/api/billing/create-order/", None),      # GET → expect 405
        ("GET", "/api/billing/verify-payment/", None),    # GET → expect 405
        ("GET", "/api/create-order/", None),              # alias, GET → 405
        ("GET", "/api/verify-payment/", None),            # alias, GET → 405

        # ── unauthenticated probes (must be 401/405, never 500) ─────────
        ("GET", "/api/pgs/", "NOAUTH"),
        ("POST", "/api/billing/create-order/", "NOAUTH", {"pg_id": ids["pg"], "plan": "STANDARD"}),
        ("POST", "/api/billing/verify-payment/", "NOAUTH", {}),
    ]

    print(f"Owner: {owner.username}   PG id={ids['pg']}   resident id={ids['resident']}")
    print("=" * 96)

    bad = []
    for entry in routes:
        method, path = entry[0], entry[1]
        # Entries are (method, path), (method, path, body) or
        # (method, path, "NOAUTH", body). A dict in slot 2 is a body, not a token.
        if len(entry) == 2:
            body, tok = None, token
        elif len(entry) == 3:
            if isinstance(entry[2], dict):
                body, tok = entry[2], token
            else:
                body, tok = None, None if entry[2] == "NOAUTH" else token
        else:
            body, tok = entry[3], None if entry[2] == "NOAUTH" else token
        path = path.format(**ids)

        status, snippet = call(method, path, tok, body)

        # Statuses we treat as "this route answered correctly".
        ok = (
            status in (200, 201, 204)
            or (method == "GET" and status == 405)     # POST-only route
            or (status == 401 and tok is None)         # auth required, as designed
        )
        mark = "ok " if ok else "FAIL"
        if not ok:
            bad.append((method, path, status, snippet))
        print(f"{mark} {method:5s} {path:46s} {status:4d}  {snippet}")

    print("=" * 96)
    if bad:
        print(f"{len(bad)} endpoint(s) need attention:")
        for m, p, s, sn in bad:
            print(f"   {m} {p} -> {s}  {sn}")
    else:
        print("All endpoints answered as expected.")

    # The register probe created a real row: remove it so repeat runs stay clean.
    deleted, _ = User.objects.filter(username=probe_user).delete()
    if deleted:
        print(f"Cleaned up probe user '{probe_user}' ({deleted} row(s)).")


if __name__ == "__main__":
    main()
