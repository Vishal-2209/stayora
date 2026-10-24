"""Clean up orphaned data left behind when the throwaway `mahipatel` owner was
deleted, then seed fresh demo data under a real owner.

Two problems this solves:

  1. Five PGs survived with `owner_id = NULL`, so they belong to nobody and no
     longer show up in any dashboard.
  2. The surviving owner (`vishalaidasani`) has zero PGs, which means the
     Razorpay `create-order` endpoint can never be exercised: it needs a PG.

Safe by default: it only prints what it WOULD do. Pass --confirm to act.

    python cleanup_and_seed.py                 # dry run
    python cleanup_and_seed.py --confirm       # delete orphans, then seed
"""

import os
import sys

import django

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "core.settings")
django.setup()

from django.contrib.auth import get_user_model  # noqa: E402

from attendance.models import Attendance  # noqa: E402
from billing.models import Subscription, SubscriptionHistory  # noqa: E402
from inventory.models import ConsumptionRule, InventoryItem  # noqa: E402
from meals.models import Meal, MealAttendance, Menu, MenuItem  # noqa: E402
from pgs.models import PG, Room  # noqa: E402
from residents.models import Resident  # noqa: E402

User = get_user_model()


def orphan_report():
    orphans = PG.objects.filter(owner__isnull=True)
    pg_ids = list(orphans.values_list("id", flat=True))
    room_ids = Room.objects.filter(pg_id__in=pg_ids).values_list("id", flat=True)
    resident_ids = Resident.objects.filter(room_id__in=room_ids).values_list("id", flat=True)
    menu_ids = Menu.objects.filter(pg_id__in=pg_ids).values_list("id", flat=True)
    meal_ids = Meal.objects.filter(pg_id__in=pg_ids).values_list("id", flat=True)

    rows = [
        ("Orphaned PGs", orphans.count()),
        ("  their rooms", Room.objects.filter(pg_id__in=pg_ids).count()),
        ("  their residents", Resident.objects.filter(id__in=resident_ids).count()),
        ("  their meals", Meal.objects.filter(id__in=meal_ids).count()),
        ("  their menus", Menu.objects.filter(id__in=menu_ids).count()),
        ("  their menu items", MenuItem.objects.filter(menu_id__in=menu_ids).count()),
        ("  their inventory", InventoryItem.objects.filter(pg_id__in=pg_ids).count()),
        ("  their rules", ConsumptionRule.objects.filter(meal_id__in=meal_ids).count()),
        ("  their attendance", Attendance.objects.filter(resident_id__in=resident_ids).count()),
        ("  their meal marks", MealAttendance.objects.filter(resident_id__in=resident_ids).count()),
        ("  their subscriptions", Subscription.objects.filter(pg_id__in=pg_ids).count()),
        ("  their billing history", SubscriptionHistory.objects.filter(pg_id__in=pg_ids).count()),
    ]
    return orphans, pg_ids, room_ids, resident_ids, menu_ids, meal_ids, rows


def main():
    confirm = "--confirm" in sys.argv

    orphans, pg_ids, room_ids, resident_ids, menu_ids, meal_ids, rows = orphan_report()

    print("Orphaned data (owner was deleted, so nobody owns these):")
    for label, n in rows:
        print(f"  {label:22s} {n:4d}")

    print(f"\nReal owners present: {User.objects.filter(role='OWNER').count()}")
    for u in User.objects.filter(role="OWNER"):
        print(f"  {u.username} (id={u.id}) owns {PG.objects.filter(owner=u).count()} PGs")

    if not confirm:
        print("\nDRY RUN: nothing deleted. Re-run with --confirm to clean + seed.")
        return

    print("\nCleaning orphans…")
    MealAttendance.objects.filter(resident_id__in=resident_ids).delete()
    SubscriptionHistory.objects.filter(pg_id__in=pg_ids).delete()
    Subscription.objects.filter(pg_id__in=pg_ids).delete()
    ConsumptionRule.objects.filter(meal_id__in=meal_ids).delete()
    InventoryItem.objects.filter(pg_id__in=pg_ids).delete()
    MenuItem.objects.filter(menu_id__in=menu_ids).delete()
    Menu.objects.filter(id__in=menu_ids).delete()
    Meal.objects.filter(id__in=meal_ids).delete()
    Resident.objects.filter(id__in=resident_ids).delete()
    Room.objects.filter(id__in=room_ids).delete()
    PG.objects.filter(owner__isnull=True).delete()
    print(f"  removed. PGs remaining: {PG.objects.count()}")

    print("\nSeeding demo data for vishalaidasani…")
    import seed_owner_demo  # noqa: E402  (module runs django.setup on import)
    sys.argv = ["seed_owner_demo.py", "--owner", "vishalaidasani"]
    seed_owner_demo.main()


if __name__ == "__main__":
    main()
