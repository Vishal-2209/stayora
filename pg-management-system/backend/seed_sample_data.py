"""Seed the Stayora database with realistic sample data.

Intended to be run once after a wipe:

    python seed_sample_data.py --wipe     # wipe everything, then seed fresh
    python seed_sample_data.py            # seed only (appends: see note below)

NOTE: without `--wipe` the resident/attendance rows are appended, so running it
twice will duplicate them. Prefer `--wipe` for a repeatable, clean result.

Creates:
    * the owner login            → vishalaidasani  (vishal@va7.dev; the demo
      password is set only when this script first creates the account)
    * 5 sample PGs + rooms + staff (a manager and a chef)
    * ~30 residents with profiles
    * weekly menus (7 days x 3 meals) and menu items
    * inventory stock + consumption rules (a few deliberately low → alerts)
    * 14 days of attendance and meal-attendance history (backdated)
    * subscriptions + billing history for each PG
"""

import datetime as dt
import os
import random
import sys

import django

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "core.settings")
django.setup()

from django.contrib.auth import get_user_model  # noqa: E402
from django.conf import settings  # noqa: E402
from django.core.management import call_command  # noqa: E402
from django.utils import timezone  # noqa: E402

from attendance.models import Attendance  # noqa: E402
from billing.models import Subscription, SubscriptionHistory  # noqa: E402
from inventory.models import ConsumptionRule, InventoryItem  # noqa: E402
from meals.models import Meal, MealAttendance, Menu, MenuItem  # noqa: E402
from pgs.models import PG, Room  # noqa: E402
from residents.models import Resident  # noqa: E402

User = get_user_model()
rng = random.Random(20261024)  # deterministic: same data every run

HISTORY_DAYS = 14

# ── Sample PGs ────────────────────────────────────────────────────────────────
PGS = [
    {
        "name": "Sunrise Boys Hostel",
        "address": "12/4, 2nd Cross, Indiranagar, Bengaluru, Karnataka 560038",
        "capacity": 48,
        "gender_type": PG.GenderType.MALE,
        "manager_name": "Rohit Sharma",
        "manager_phone": "+91 98450 11223",
        "manager_email": "rohit@stayora.in",
        "amenities": "WiFi, AC, Attached Bath, Laundry, 24x7 Power Backup, RO Water, Common TV Room",
        "rules": "No smoking inside rooms. Visitors allowed in the common area only until 9 PM. Quiet hours after 11 PM.",
        "floors": 3,
        "rooms_per_floor": 4,
        "room_capacity": 4,
    },
    {
        "name": "Lakeview Girls PG",
        "address": "44, 1st Floor, HSR Layout Sector 2, Bengaluru, Karnataka 560102",
        "capacity": 36,
        "gender_type": PG.GenderType.FEMALE,
        "manager_name": "Anita Deshmukh",
        "manager_phone": "+91 99001 44556",
        "manager_email": "anita@stayora.in",
        "amenities": "WiFi, AC, Attached Bath, Housekeeping, Gated Entry, RO Water, Study Desks",
        "rules": "Gate closes at 10 PM. No cooking in rooms. Visitors must be registered at the front desk.",
        "floors": 3,
        "rooms_per_floor": 4,
        "room_capacity": 3,
    },
    {
        "name": "Green Nest Co-ed PG",
        "address": "Plot 7, Kondapur Main Road, Kondapur, Hyderabad, Telangana 500084",
        "capacity": 60,
        "gender_type": PG.GenderType.COED,
        "manager_name": "Suresh Rao",
        "manager_phone": "+91 90000 77889",
        "manager_email": "suresh@stayora.in",
        "amenities": "WiFi, AC, Laundry, Gym, Parking, Common Kitchen, 24x7 Security",
        "rules": "Separate wings for boys and girls. No loud music after 10:30 PM. Laundry twice a week.",
        "floors": 4,
        "rooms_per_floor": 4,
        "room_capacity": 4,
    },
    {
        "name": "Urban Stay - Koramangala",
        "address": "504, 5th Block, Koramangala, Bengaluru, Karnataka 560095",
        "capacity": 30,
        "gender_type": PG.GenderType.MALE,
        "manager_name": "Vikram Nair",
        "manager_phone": "+91 97400 22334",
        "manager_email": "vikram@stayora.in",
        "amenities": "WiFi, AC, Attached Bath, Refrigerator, Microwave, Co-working Corner",
        "rules": "Self-cooking allowed in the shared kitchen. Clean your own utensils. No pets.",
        "floors": 3,
        "rooms_per_floor": 3,
        "room_capacity": 3,
    },
    {
        "name": "Maple Residency",
        "address": "9, 200 Feet Road, Anna Nagar West, Chennai, Tamil Nadu 600040",
        "capacity": 42,
        "gender_type": PG.GenderType.FEMALE,
        "manager_name": "Lakshmi Venkat",
        "manager_phone": "+91 98840 55667",
        "manager_email": "lakshmi@stayora.in",
        "amenities": "WiFi, AC, Attached Bath, Housekeeping, CCTV, Rooftop Sit-out, RO Water",
        "rules": "Id card mandatory at entry. No guests in rooms. Waste must be segregated.",
        "floors": 3,
        "rooms_per_floor": 4,
        "room_capacity": 4,
    },
]

MALE_NAMES = [
    "Aarav Sharma", "Vivaan Verma", "Aditya Nair", "Vihaan Gupta", "Arjun Reddy",
    "Sai Krishnan", "Rohan Mehta", "Kabir Singh", "Ishaan Patel", "Dhruv Iyer",
    "Neel Joshi", "Yash Thakur", "Karan Malhotra", "Siddharth Rao", "Harsh Vardhan",
    "Manav Kulkarni", "Tanish Bhatt", "Devansh Choudhary", "Rahul Pillai", "Nikhil Saxena",
]

FEMALE_NAMES = [
    "Ananya Iyer", "Diya Kapoor", "Ishita Rao", "Sneha Reddy", "Priya Nair",
    "Kavya Sharma", "Meera Krishnan", "Riya Gupta", "Shreya Joshi", "Neha Pillai",
    "Pooja Mehta", "Sana Khan", "Aditi Bhat", "Tanvi Deshmukh", "Simran Kaur",
    "Lakshmi Menon", "Ritika Agarwal", "Zoya Sheikh", "Harini Subramanian", "Nikita Chauhan",
]

BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"]

BREAKFAST = [
    ["Poha", "Masala Chai", "Boiled Eggs"],
    ["Idli Sambar", "Coconut Chutney", "Filter Coffee"],
    ["Aloo Paratha", "Curd", "Pickle", "Tea"],
    ["Upma", "Fruit Bowl", "Masala Chai"],
    ["Bread Omelette", "Banana", "Coffee"],
    ["Masala Dosa", "Sambar", "Chutney"],
    ["Chole Bhature", "Onion Salad", "Lassi"],
]
LUNCH = [
    ["Dal Tadka", "Jeera Rice", "Roti", "Aloo Sabzi", "Curd"],
    ["Rajma", "Steamed Rice", "Roti", "Green Salad"],
    ["Sambar", "Rice", "Beans Poriyal", "Roti", "Papad"],
    ["Palak Paneer", "Dal Fry", "Rice", "Roti"],
    ["Chicken Curry", "Rice", "Roti", "Onion Salad"],
    ["Veg Pulao", "Raita", "Dal Tadka", "Papad"],
    ["Biryani", "Mirchi Ka Salan", "Raita", "Gulab Jamun"],
]
DINNER = [
    ["Dal Fry", "Roti", "Mixed Veg", "Rice"],
    ["Kadhi Pakora", "Rice", "Roti", "Salad"],
    ["Matar Paneer", "Jeera Rice", "Roti"],
    ["Egg Curry", "Rice", "Roti", "Salad"],
    ["Veg Hakka Noodles", "Manchurian", "Soup"],
    ["Chana Masala", "Rice", "Roti", "Curd"],
    ["Soup", "Garlic Bread", "Pasta", "Salad"],
]

WEEKDAYS = [d.value for d in Menu.DayOfWeek]
MEAL_TYPES = [m.value for m in Menu.MealType]
MENU_BY_TYPE = {"BREAKFAST": BREAKFAST, "LUNCH": LUNCH, "DINNER": DINNER}

INVENTORY = [
    ("Rice", "kg", 180.0, 60.0),
    ("Wheat Flour", "kg", 90.0, 40.0),
    ("Toor Dal", "kg", 45.0, 25.0),
    ("Cooking Oil", "liters", 38.0, 20.0),
    ("Milk", "liters", 22.0, 30.0),      # low on purpose → reorder alert
    ("Eggs", "units", 140.0, 120.0),
    ("Sugar", "kg", 26.0, 15.0),
    ("Tea Leaves", "kg", 6.5, 4.0),
    ("Onions", "kg", 18.0, 25.0),        # low on purpose → reorder alert
    ("Potatoes", "kg", 32.0, 20.0),
    ("Tomatoes", "kg", 14.0, 18.0),      # low on purpose → reorder alert),
    ("Curd", "liters", 16.0, 12.0),
    ("Bread", "loaves", 48.0, 30.0),
    ("Chicken", "kg", 24.0, 15.0),
    ("Paneer", "kg", 11.0, 8.0),
]

# meal → inventory item → quantity consumed per person
CONSUMPTION = [
    ("Rice", 0.18),
    ("Wheat Flour", 0.09),
    ("Toor Dal", 0.05),
    ("Cooking Oil", 0.03),
    ("Milk", 0.15),
    ("Sugar", 0.02),
    ("Tea Leaves", 0.006),
    ("Onions", 0.04),
    ("Potatoes", 0.05),
    ("Tomatoes", 0.03),
    ("Curd", 0.06),
    ("Bread", 0.12),
    ("Eggs", 0.6),
    ("Chicken", 0.08),
    ("Paneer", 0.05),
]

PLANS = [Subscription.PlanType.BASIC, Subscription.PlanType.STANDARD,
         Subscription.PlanType.PREMIUM, Subscription.PlanType.STANDARD,
         Subscription.PlanType.PREMIUM]


def seed_owner():
    owner, created = User.objects.get_or_create(
        username="vishalaidasani",
        defaults={
            "email": "vishal@va7.dev",
            "first_name": "Vishal",
            "last_name": "Aidasani",
            "role": User.Role.OWNER,
            "is_staff": True,
            "is_superuser": True,
        },
    )
    if created:
        # Password and staff flags only on FIRST creation. This function used
        # to re-apply them on every run, so re-seeding silently reset the
        # account back to admin123 and re-granted superuser even after the
        # password was changed or the account demoted — a backdoor that any
        # re-run reopened.
        owner.set_password("admin123")
        owner.save()
    return owner


def seed_pgs(owner):
    pgs = []
    for spec in PGS:
        pg, _ = PG.objects.get_or_create(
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
        pgs.append((pg, spec))

        # Rooms: 201, 202 … per floor
        rooms = []
        for floor in range(1, spec["floors"] + 1):
            for n in range(1, spec["rooms_per_floor"] + 1):
                number = f"{floor}0{n}"
                room, _ = Room.objects.get_or_create(
                    pg=pg,
                    room_number=number,
                    defaults={"floor": floor, "capacity": spec["room_capacity"]},
                )
                rooms.append(room)
        # attach cached rooms onto the pg object for later use
        spec["_rooms"] = rooms

    return pgs


def seed_staff(pgs):
    """One manager and one chef, so all three roles are demo-able."""
    samples = [
        ("priya.menon", "priya@stayora.in", "Priya", "Menon", User.Role.MANAGER, pgs[0][0]),
        ("chef.arun", "arun@stayora.in", "Arun", "Kumar", User.Role.CHEF, pgs[0][0]),
        ("chef.meena", "meena@stayora.in", "Meena", "Joseph", User.Role.CHEF, pgs[1][0]),
        ("manager.imran", "imran@stayora.in", "Imran", "Qureshi", User.Role.MANAGER, pgs[2][0]),
    ]
    for username, email, first, last, role, pg in samples:
        u, created = User.objects.get_or_create(
            username=username,
            defaults={
                "email": email,
                "first_name": first,
                "last_name": last,
                "role": role,
                "pg": pg,
            },
        )
        if created:
            u.set_password("staff123")
            u.save()


def seed_residents(pgs):
    """Fill rooms with residents; a few are marked LEFT for realism."""
    residents = []
    backdate = []  # (resident, days_ago)
    male_i = female_i = 0

    for pg, spec in pgs:
        taken = 0
        limit = min(spec["capacity"], 14)  # keep the dataset readable
        for room in spec["_rooms"]:
            if taken >= limit:
                break
            for _ in range(room.capacity):
                if taken >= limit:
                    break

                if spec["gender_type"] == PG.GenderType.MALE:
                    name = MALE_NAMES[male_i % len(MALE_NAMES)]
                    male_i += 1
                elif spec["gender_type"] == PG.GenderType.FEMALE:
                    name = FEMALE_NAMES[female_i % len(FEMALE_NAMES)]
                    female_i += 1
                else:  # COED: alternate so wings stay mixed
                    if taken % 2 == 0:
                        name = MALE_NAMES[male_i % len(MALE_NAMES)]
                        male_i += 1
                    else:
                        name = FEMALE_NAMES[female_i % len(FEMALE_NAMES)]
                        female_i += 1

                first, last = name.split(" ", 1)
                slug = f"{first.lower()}.{last.lower()}"
                age = rng.randint(20, 27)
                resident = Resident(
                    name=name,
                    phone=f"+91 9{rng.randint(10000000, 99999999)}",
                    email=f"{slug}@example.com",
                    date_of_birth=dt.date(2026 - age, rng.randint(1, 12), rng.randint(1, 28)),
                    blood_group=rng.choice(BLOOD_GROUPS),
                    emergency_contact_name=f"{rng.choice(['Suresh', 'Ramesh', 'Sunita', 'Kamala', 'Anil'])} {last}",
                    emergency_contact_phone=f"+91 9{rng.randint(10000000, 99999999)}",
                    permanent_address=f"{rng.randint(1, 99)}, {rng.choice(['MG Road', 'Station Road', 'Gandhi Nagar', 'Civil Lines'])}, "
                                      f"{rng.choice(['Pune', 'Nagpur', 'Vijayawada', 'Coimbatore', 'Jaipur', 'Lucknow'])}",
                    id_proof_type=rng.choice(["Aadhaar", "PAN", "Aadhaar"]),
                    id_proof_number=f"{rng.randint(1000, 9999)} {rng.randint(1000, 9999)} {rng.randint(1000, 9999)}",
                    room=room,
                    status=Resident.Status.ACTIVE if rng.random() > 0.08 else Resident.Status.LEFT,
                )
                residents.append(resident)
                backdate.append(rng.randint(15, 400))
                taken += 1

    Resident.objects.bulk_create(residents)

    # joining_date is auto_now_add, so backdate in bulk afterwards
    for resident, days_ago in zip(residents, backdate):
        Resident.objects.filter(pk=resident.pk).update(
            joining_date=dt.date.today() - dt.timedelta(days=days_ago)
        )

    return residents


def seed_meals_and_menus(pgs):
    meals, menus, items = [], [], []

    for pg, _spec in pgs:
        for slot, label in Meal.TimeSlot.choices:
            meal, created = Meal.objects.get_or_create(
                pg=pg, time_slot=slot, defaults={"name": label}
            )
            if created:
                meals.append(meal)

        for day in WEEKDAYS:
            day_idx = WEEKDAYS.index(day)
            for meal_type in MEAL_TYPES:
                menu, created = Menu.objects.get_or_create(
                    pg=pg, day_of_week=day, meal_type=meal_type
                )
                if created:
                    menus.append(menu)

    Menu.objects.bulk_create(menus)

    # fill every menu created by this run (cheap: all menus that have no items)
    for menu in Menu.objects.filter(items__isnull=True):
        options = MENU_BY_TYPE[menu.meal_type]
        day_idx = WEEKDAYS.index(menu.day_of_week)
        chosen = options[day_idx % len(options)]
        items += [MenuItem(menu=menu, item_name=n) for n in chosen]

    MenuItem.objects.bulk_create(items)
    return meals


def seed_inventory(pgs):
    for pg, _spec in pgs:
        for name, unit, current, minimum in INVENTORY:
            # leave a couple of items with stale stock for variety
            if name in ("Milk", "Onions", "Tomatoes"):
                current = minimum * rng.uniform(0.4, 0.9)  # below minimum → alert
            InventoryItem.objects.get_or_create(
                pg=pg,
                name=name,
                defaults={
                    "unit": unit,
                    "current_stock": round(current, 1),
                    "minimum_stock": minimum,
                },
            )

        # consumption rules only for the first two meal types to keep it light
        meals = Meal.objects.filter(pg=pg)
        items = {i.name: i for i in InventoryItem.objects.filter(pg=pg)}
        rules = []
        for meal in meals:
            for item_name, qty in CONSUMPTION:
                item = items.get(item_name)
                if not item:
                    continue
                rules.append(ConsumptionRule(
                    meal=meal, inventory_item=item, quantity_per_person=qty
                ))
        ConsumptionRule.objects.bulk_create(rules, ignore_conflicts=True)


def seed_history(residents, pgs):
    """14 days of attendance + meal attendance so charts and analytics look alive."""
    today = dt.date.today()
    active = [r for r in residents if r.status == Resident.Status.ACTIVE]
    if not active:
        return

    entry_rows, exit_rows, meal_rows = [], [], []
    assignments = []  # (attendance row, day): used to backdate afterwards
    tz = timezone.get_current_timezone()

    for offset in range(HISTORY_DAYS):
        day = today - dt.timedelta(days=offset)
        if day.weekday() >= 5 and rng.random() < 0.35:  # a few quieter weekend days
            continue
        for r in active:
            if rng.random() < 0.12:  # absent
                continue
            entry = Attendance(resident=r, scan_type=Attendance.ScanType.ENTRY)
            leaving = Attendance(resident=r, scan_type=Attendance.ScanType.EXIT)
            entry_rows.append(entry)
            exit_rows.append(leaving)
            assignments.append((entry, day))
            assignments.append((leaving, day))

            for meal_type in MEAL_TYPES:
                if rng.random() < 0.78:
                    meal_rows.append(MealAttendance(
                        resident=r,
                        meal_type=meal_type,
                        date=day,
                        timestamp=dt.datetime.combine(day, dt.time(12, 30), tzinfo=tz),
                    ))

    all_rows = entry_rows + exit_rows
    Attendance.objects.bulk_create(all_rows)
    MealAttendance.objects.bulk_create(meal_rows, ignore_conflicts=True)

    # `timestamp` is auto_now_add, so it lands on "now": rewrite it per day.
    # Postgres returns pks from bulk_create; if not, leave the rows on today.
    if any(r.pk is None for r in all_rows):
        print("  ! bulk_create returned no pks: attendance left on today's date.")
        return

    grouped = {}
    for row, day in assignments:
        grouped.setdefault((row.scan_type, day), []).append(row.pk)

    for (scan_type, day), pks in grouped.items():
        hour = 8 if scan_type == Attendance.ScanType.ENTRY else 21
        Attendance.objects.filter(pk__in=pks).update(
            timestamp=dt.datetime.combine(day, dt.time(hour, rng.randint(0, 59)), tzinfo=tz)
        )


def seed_subscriptions(pgs):
    now = timezone.now()
    for i, (pg, _spec) in enumerate(pgs):
        plan = PLANS[i % len(PLANS)]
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
                pg=pg,
                plan=plan,
                action=SubscriptionHistory.ActionType.PURCHASE,
                amount={"BASIC": 0, "STANDARD": 3999, "PREMIUM": 7999}[plan],
                timestamp=now - dt.timedelta(days=90),
                notes="Sample subscription seeded for demo.",
            )


def main():
    # Demo seeding writes a known superuser login and fake residents: on a
    # production settings module that is a backdoor, not a fixture. The
    # scripts are for local development only, where DEBUG is on.
    if not settings.DEBUG:
        sys.exit(
            "Refusing to seed: DJANGO_DEBUG is off, so this looks like a "
            "production settings module. Demo accounts (incl. a superuser) "
            "must never be written to live data."
        )

    if "--wipe" in sys.argv:
        print("Wiping database…")
        call_command("flush", interactive=False, verbosity=0)

    owner = seed_owner()
    print(f"Owner: {owner.username}  ({owner.email})")

    pgs = seed_pgs(owner)
    print(f"PGs: {len(pgs)}  ·  rooms: {Room.objects.count()}")

    seed_staff(pgs)
    residents = seed_residents(pgs)
    print(f"Residents: {Resident.objects.count()}  ·  users: {User.objects.count()}")

    seed_meals_and_menus(pgs)
    seed_inventory(pgs)
    print(f"Menus: {Menu.objects.count()}  ·  items: {MenuItem.objects.count()}  ·  "
          f"inventory: {InventoryItem.objects.count()}")

    seed_history(residents, pgs)
    print(f"Attendance rows: {Attendance.objects.count()}  ·  "
          f"meal attendance: {MealAttendance.objects.count()}")

    seed_subscriptions(pgs)
    print(f"Subscriptions: {Subscription.objects.count()}")
    print("Done.")


if __name__ == "__main__":
    main()
