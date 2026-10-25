"""Seed realistic demo data into an EXISTING owner account.

Unlike `seed_sample_data.py` (which wipes and rebuilds everything), this script
is additive: it attaches fresh data to the owner you already log in with, and
never touches other users' rows.

    python seed_owner_demo.py                      # owner = vishalaidasani
    python seed_owner_demo.py --owner someuser     # any other owner

Its real purpose is to make the Razorpay flow testable end to end. Every PG is
seeded in a DIFFERENT subscription state, so all three payment paths are
reachable:

    PG 1  "Harbour View Residency"   no subscription  -> full price is charged
    PG 2  "Maple Court Hostel"       BASIC active     -> upgrade charges the difference
    PG 3  "Cedar Heights PG"         STANDARD active  -> PREMIUM upgrade = Rs 4,000

Everything is idempotent: re-running it will not duplicate rows.
"""

import datetime as dt
import os
import random
import sys

import django

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "core.settings")
django.setup()

from django.contrib.auth import get_user_model  # noqa: E402
from django.utils import timezone  # noqa: E402

from attendance.models import Attendance  # noqa: E402
from billing.models import Subscription, SubscriptionHistory  # noqa: E402
from inventory.models import ConsumptionRule, InventoryItem  # noqa: E402
from meals.models import Meal, MealAttendance, Menu, MenuItem  # noqa: E402
from pgs.models import PG, Room  # noqa: E402
from residents.models import Resident  # noqa: E402

User = get_user_model()
rng = random.Random(20261024)
HISTORY_DAYS = 14

# ── Demo PGs ─────────────────────────────────────────────────────────────────
# `plan` is the subscription to seed; None means "no subscription yet".
DEMO_PGS = [
    {
        "name": "Harbour View Residency",
        "address": "18, Marine Drive, Worli, Mumbai, Maharashtra 400030",
        "capacity": 40,
        "gender_type": PG.GenderType.MALE,
        "manager_name": "Rohit Sharma",
        "manager_phone": "+91 98450 11223",
        "manager_email": "rohit@stayora.in",
        "amenities": "WiFi, AC, Attached Bath, Laundry, 24x7 Power Backup, RO Water",
        "rules": "No smoking inside rooms. Quiet hours after 11 PM.",
        "floors": 3,
        "rooms_per_floor": 4,
        "room_capacity": 4,
        "plan": None,                    # -> Razorpay charges full price
    },
    {
        "name": "Maple Court Hostel",
        "address": "44, 1st Floor, HSR Layout Sector 2, Bengaluru, Karnataka 560102",
        "capacity": 36,
        "gender_type": PG.GenderType.FEMALE,
        "manager_name": "Anita Deshmukh",
        "manager_phone": "+91 99001 44556",
        "manager_email": "anita@stayora.in",
        "amenities": "WiFi, AC, Attached Bath, Housekeeping, Gated Entry, RO Water",
        "rules": "Gate closes at 10 PM. No cooking in rooms.",
        "floors": 3,
        "rooms_per_floor": 4,
        "room_capacity": 3,
        "plan": Subscription.PlanType.BASIC,     # -> upgrade charges difference
    },
    {
        "name": "Cedar Heights PG",
        "address": "Plot 7, Kondapur Main Road, Hyderabad, Telangana 500084",
        "capacity": 48,
        "gender_type": PG.GenderType.COED,
        "manager_name": "Suresh Rao",
        "manager_phone": "+91 90000 77889",
        "manager_email": "suresh@stayora.in",
        "amenities": "WiFi, AC, Laundry, Gym, Parking, Common Kitchen, 24x7 Security",
        "rules": "Separate wings for boys and girls. Laundry twice a week.",
        "floors": 4,
        "rooms_per_floor": 3,
        "room_capacity": 4,
        "plan": Subscription.PlanType.STANDARD,  # -> PREMIUM upgrade = Rs 4,000
    },
]

MALE_NAMES = [
    "Aarav Sharma", "Vivaan Verma", "Aditya Nair", "Vihaan Gupta", "Arjun Reddy",
    "Sai Krishnan", "Rohan Mehta", "Kabir Singh", "Ishaan Patel", "Dhruv Iyer",
    "Neel Joshi", "Yash Thakur", "Karan Malhotra", "Siddharth Rao", "Harsh Vardhan",
]
FEMALE_NAMES = [
    "Ananya Iyer", "Diya Kapoor", "Ishita Rao", "Sneha Reddy", "Priya Nair",
    "Kavya Sharma", "Meera Krishnan", "Riya Gupta", "Shreya Joshi", "Neha Pillai",
    "Pooja Mehta", "Sana Khan", "Aditi Bhat", "Tanvi Deshmukh", "Simran Kaur",
]
BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"]

BREAKFAST = [
    ["Poha", "Masala Chai", "Boiled Eggs"],
    ["Idli Sambar", "Coconut Chutney", "Filter Coffee"],
    ["Aloo Paratha", "Curd", "Pickle", "Tea"],
    ["Upma", "Fruit Bowl", "Masala Chai"],
]
LUNCH = [
    ["Dal Tadka", "Jeera Rice", "Roti", "Aloo Sabzi", "Curd"],
    ["Rajma", "Steamed Rice", "Roti", "Green Salad"],
    ["Sambar", "Rice", "Beans Poriyal", "Roti", "Papad"],
    ["Palak Paneer", "Dal Fry", "Rice", "Roti"],
]
DINNER = [
    ["Dal Fry", "Roti", "Mixed Veg", "Rice"],
    ["Kadhi Pakora", "Rice", "Roti", "Salad"],
    ["Matar Paneer", "Jeera Rice", "Roti"],
    ["Egg Curry", "Rice", "Roti", "Salad"],
]
MENU_BY_TYPE = {"BREAKFAST": BREAKFAST, "LUNCH": LUNCH, "DINNER": DINNER}

# (name, unit, current, minimum): three sit below minimum so reorder alerts show
INVENTORY = [
    ("Rice", "kg", 180.0, 60.0),
    ("Wheat Flour", "kg", 90.0, 40.0),
    ("Toor Dal", "kg", 45.0, 25.0),
    ("Cooking Oil", "liters", 38.0, 20.0),
    ("Milk", "liters", 16.0, 30.0),
    ("Eggs", "units", 140.0, 120.0),
    ("Sugar", "kg", 26.0, 15.0),
    ("Tea Leaves", "kg", 6.5, 4.0),
    ("Onions", "kg", 14.0, 25.0),
    ("Potatoes", "kg", 32.0, 20.0),
    ("Tomatoes", "kg", 11.0, 18.0),
    ("Curd", "liters", 16.0, 12.0),
    ("Bread", "loaves", 48.0, 30.0),
    ("Chicken", "kg", 24.0, 15.0),
    ("Paneer", "kg", 11.0, 8.0),
]

CONSUMPTION = [
    ("Rice", 0.18), ("Wheat Flour", 0.09), ("Toor Dal", 0.05), ("Cooking Oil", 0.03),
    ("Milk", 0.15), ("Sugar", 0.02), ("Tea Leaves", 0.006), ("Onions", 0.04),
    ("Potatoes", 0.05), ("Tomatoes", 0.03), ("Curd", 0.06), ("Bread", 0.12),
    ("Eggs", 0.6), ("Chicken", 0.08), ("Paneer", 0.05),
]

WEEKDAYS = [d.value for d in Menu.DayOfWeek]
MEAL_TYPES = [m.value for m in Menu.MealType]
PLAN_AMOUNT = {"BASIC": 0, "STANDARD": 3999, "PREMIUM": 7999}


def get_owner(username):
    owner = User.objects.filter(username=username).first()
    if owner is None:
        sys.exit(f"No user named {username!r}. Pass --owner <username>.")
    if owner.role != User.Role.OWNER:
        sys.exit(f"{username!r} has role {owner.role}, not OWNER.")
    return owner


def seed_pgs(owner):
    pgs = []
    for spec in DEMO_PGS:
        pg, created = PG.objects.get_or_create(
            name=spec["name"],
            defaults={
                "owner": owner,
                "address": spec["address"],
                "capacity": spec["capacity"],
                "manager_name": spec["manager_name"],
                "manager_phone": spec["manager_phone"],
                "manager_email": spec["manager_email"],
                "gender_type": spec["gender_type"],
                "amenities": spec["amenities"],
                "rules": spec["rules"],
            },
        )
        # A name collision would mean this PG already exists under another
        # owner; skip it rather than silently re-homing someone else's data.
        if pg.owner_id != owner.id:
            print(f"  ! {spec['name']!r} belongs to another owner: skipped.")
            continue

        rooms = []
        for floor in range(1, spec["floors"] + 1):
            for n in range(1, spec["rooms_per_floor"] + 1):
                room, _ = Room.objects.get_or_create(
                    pg=pg,
                    room_number=f"{floor}0{n}",
                    defaults={"floor": floor, "capacity": spec["room_capacity"]},
                )
                rooms.append(room)
        spec["_pg"] = pg
        spec["_rooms"] = rooms
        pgs.append(spec)
    return pgs


def seed_staff(owner, pgs):
    samples = [
        ("demo.manager", "manager@stayora.in", "Priya", "Menon", User.Role.MANAGER, pgs[0]["_pg"]),
        ("demo.chef", "chef@stayora.in", "Arun", "Kumar", User.Role.CHEF, pgs[0]["_pg"]),
    ]
    for username, email, first, last, role, pg in samples:
        u, created = User.objects.get_or_create(
            username=username,
            defaults={"email": email, "first_name": first, "last_name": last,
                      "role": role, "pg": pg},
        )
        if created:
            u.set_password("staff123")
            u.save()


def seed_residents(pgs):
    """Fill rooms with residents. Skips PGs that already have some."""
    male_i = female_i = 0
    for spec in pgs:
        pg = spec["_pg"]
        if Resident.objects.filter(room__pg=pg).exists():
            print(f"  · {pg.name}: residents already present: skipped.")
            continue

        rows, backdate = [], []
        taken = 0
        limit = min(spec["capacity"], 12)
        for room in spec["_rooms"]:
            if taken >= limit:
                break
            for _ in range(room.capacity):
                if taken >= limit:
                    break
                gt = spec["gender_type"]
                if gt == PG.GenderType.MALE:
                    name = MALE_NAMES[male_i % len(MALE_NAMES)]; male_i += 1
                elif gt == PG.GenderType.FEMALE:
                    name = FEMALE_NAMES[female_i % len(FEMALE_NAMES)]; female_i += 1
                else:
                    if taken % 2 == 0:
                        name = MALE_NAMES[male_i % len(MALE_NAMES)]; male_i += 1
                    else:
                        name = FEMALE_NAMES[female_i % len(FEMALE_NAMES)]; female_i += 1

                first, last = name.split(" ", 1)
                age = rng.randint(20, 27)
                rows.append(Resident(
                    name=name,
                    phone=f"+91 9{rng.randint(10000000, 99999999)}",
                    email=f"{first.lower()}.{last.lower()}@example.com",
                    date_of_birth=dt.date(2026 - age, rng.randint(1, 12), rng.randint(1, 28)),
                    blood_group=rng.choice(BLOOD_GROUPS),
                    emergency_contact_name=f"{rng.choice(['Suresh', 'Ramesh', 'Sunita', 'Kamala'])} {last}",
                    emergency_contact_phone=f"+91 9{rng.randint(10000000, 99999999)}",
                    permanent_address=f"{rng.randint(1, 99)}, MG Road, Pune",
                    id_proof_type=rng.choice(["Aadhaar", "PAN"]),
                    id_proof_number=f"{rng.randint(1000, 9999)} {rng.randint(1000, 9999)} {rng.randint(1000, 9999)}",
                    room=room,
                    status=Resident.Status.ACTIVE if rng.random() > 0.1 else Resident.Status.LEFT,
                ))
                backdate.append(rng.randint(15, 400))
                taken += 1

        Resident.objects.bulk_create(rows)
        # joining_date is auto_now_add, so backdate in bulk afterwards
        for resident, days_ago in zip(rows, backdate):
            Resident.objects.filter(pk=resident.pk).update(
                joining_date=dt.date.today() - dt.timedelta(days=days_ago)
            )
        print(f"  · {pg.name}: {len(rows)} residents.")


def seed_meals_and_menus(pgs):
    for spec in pgs:
        pg = spec["_pg"]
        for slot, label in Meal.TimeSlot.choices:
            Meal.objects.get_or_create(pg=pg, time_slot=slot, defaults={"name": label})

        for day in WEEKDAYS:
            for meal_type in MEAL_TYPES:
                menu, _ = Menu.objects.get_or_create(
                    pg=pg, day_of_week=day, meal_type=meal_type
                )
                if not menu.items.exists():
                    options = MENU_BY_TYPE[meal_type]
                    MenuItem.objects.bulk_create([
                        MenuItem(menu=menu, item_name=n)
                        for n in options[WEEKDAYS.index(day) % len(options)]
                    ])


def seed_inventory(pgs):
    for spec in pgs:
        pg = spec["_pg"]
        for name, unit, current, minimum in INVENTORY:
            InventoryItem.objects.get_or_create(
                pg=pg, name=name,
                defaults={"unit": unit, "current_stock": current,
                          "minimum_stock": minimum},
            )
        items = {i.name: i for i in InventoryItem.objects.filter(pg=pg)}
        rules = []
        for meal in Meal.objects.filter(pg=pg):
            for item_name, qty in CONSUMPTION:
                item = items.get(item_name)
                if item:
                    rules.append(ConsumptionRule(
                        meal=meal, inventory_item=item, quantity_per_person=qty))
        ConsumptionRule.objects.bulk_create(rules, ignore_conflicts=True)


def seed_history(pgs):
    """14 days of attendance + meal attendance so charts look alive."""
    today = dt.date.today()
    tz = timezone.get_current_timezone()

    for spec in pgs:
        pg = spec["_pg"]
        if Attendance.objects.filter(resident__room__pg=pg).exists():
            continue
        active = list(Resident.objects.filter(
            room__pg=pg, status=Resident.Status.ACTIVE))
        if not active:
            continue

        entries, exits, meals = [], [], []
        assignments = []
        for offset in range(HISTORY_DAYS):
            day = today - dt.timedelta(days=offset)
            if day.weekday() >= 5 and rng.random() < 0.35:
                continue
            for r in active:
                if rng.random() < 0.12:
                    continue
                entry = Attendance(resident=r, scan_type=Attendance.ScanType.ENTRY)
                leave = Attendance(resident=r, scan_type=Attendance.ScanType.EXIT)
                entries.append(entry); exits.append(leave)
                assignments += [(entry, day), (leave, day)]
                for meal_type in MEAL_TYPES:
                    if rng.random() < 0.78:
                        meals.append(MealAttendance(
                            resident=r, meal_type=meal_type, date=day,
                            timestamp=dt.datetime.combine(day, dt.time(12, 30), tzinfo=tz)))

        rows = entries + exits
        Attendance.objects.bulk_create(rows)
        MealAttendance.objects.bulk_create(meals, ignore_conflicts=True)

        if any(r.pk is None for r in rows):
            continue
        grouped = {}
        for row, day in assignments:
            grouped.setdefault((row.scan_type, day), []).append(row.pk)
        for (scan_type, day), pks in grouped.items():
            hour = 8 if scan_type == Attendance.ScanType.ENTRY else 21
            Attendance.objects.filter(pk__in=pks).update(
                timestamp=dt.datetime.combine(day, dt.time(hour, rng.randint(0, 59)), tzinfo=tz))

        print(f"  · {pg.name}: {len(rows)} attendance rows, {len(meals)} meal marks.")


def seed_subscriptions(pgs):
    """Give each PG the subscription state its demo purpose calls for."""
    now = timezone.now()
    for spec in pgs:
        pg = spec["_pg"]
        plan = spec["plan"]
        if plan is None:
            sub = Subscription.objects.filter(pg=pg).first()
            if sub:
                print(f"  · {pg.name}: no subscription (was {sub.plan}): Razorpay "
                      f"will charge full price.")
            else:
                print(f"  · {pg.name}: no subscription: Razorpay charges full price.")
            continue

        sub, created = Subscription.objects.get_or_create(
            pg=pg,
            defaults={
                "plan": plan,
                "status": Subscription.StatusType.ACTIVE,
                "start_date": now - dt.timedelta(days=90),
                "end_date": now + dt.timedelta(days=275),
            },
        )
        if created:
            SubscriptionHistory.objects.create(
                pg=pg, plan=plan,
                action=SubscriptionHistory.ActionType.PURCHASE,
                amount=PLAN_AMOUNT[plan],
                timestamp=now - dt.timedelta(days=90),
                notes=f"Seeded {plan} plan for demo.",
            )
        print(f"  · {pg.name}: {sub.plan} subscription active.")


def main():
    # Additive demo rows (fake residents, fixed subscriptions) have no place
    # in live data; this script is a local-development tool only.
    from django.conf import settings
    if not settings.DEBUG:
        sys.exit(
            "Refusing to seed: DJANGO_DEBUG is off, so this looks like a "
            "production settings module. Demo data must never be written to "
            "live data."
        )

    username = "vishalaidasani"
    if "--owner" in sys.argv:
        username = sys.argv[sys.argv.index("--owner") + 1]

    owner = get_owner(username)
    print(f"Owner: {owner.username} (id={owner.id}, {owner.email})\n")

    print("PGs + rooms:")
    pgs = seed_pgs(owner)
    print(f"  -> {len(pgs)} demo PGs, {Room.objects.filter(pg__owner=owner).count()} rooms\n")

    print("Staff:")
    seed_staff(owner, pgs)
    print(f"  -> {User.objects.filter(pg__owner=owner).count()} staff users\n")

    print("Residents:")
    seed_residents(pgs)

    print("\nMenus, inventory, consumption rules:")
    seed_meals_and_menus(pgs)
    seed_inventory(pgs)
    print(f"  -> menus {Menu.objects.filter(pg__owner=owner).count()}"
          f" | items {MenuItem.objects.filter(menu__pg__owner=owner).count()}"
          f" | inventory {InventoryItem.objects.filter(pg__owner=owner).count()}"
          f" | rules {ConsumptionRule.objects.filter(meal__pg__owner=owner).count()}\n")

    print("Attendance history:")
    seed_history(pgs)

    print("\nSubscriptions:")
    seed_subscriptions(pgs)

    total_res = Resident.objects.filter(room__pg__owner=owner).count()
    print(f"\nDone. Owner now has: "
          f"{PG.objects.filter(owner=owner).count()} PGs, "
          f"{total_res} residents, "
          f"{Subscription.objects.filter(pg__owner=owner).count()} subscriptions.")


if __name__ == "__main__":
    main()
