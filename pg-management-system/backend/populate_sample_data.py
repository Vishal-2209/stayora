import os
import sys
import django
import getpass
from django.utils import timezone
from datetime import timedelta

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from django.contrib.auth import get_user_model
from pgs.models import PG, Room
from residents.models import Resident
from billing.models import Subscription, SubscriptionHistory
from meals.models import Meal, Menu, MenuItem, MealAttendance
from inventory.models import InventoryItem, ConsumptionRule, GroceryItem
from attendance.models import FaceScanLog

User = get_user_model()

default_password = os.environ.get('SAMPLE_DATA_PASSWORD') or getpass.getpass('Enter password for sample users: ')

print("=== STARTING SAMPLE DATA POPULATION ===")

# Clean up existing database tables
print("Cleaning old test/sample data...")
FaceScanLog.objects.all().delete()
MealAttendance.objects.all().delete()
MenuItem.objects.all().delete()
Menu.objects.all().delete()
ConsumptionRule.objects.all().delete()
InventoryItem.objects.all().delete()
GroceryItem.objects.all().delete()
Meal.objects.all().delete()
SubscriptionHistory.objects.all().delete()
Subscription.objects.all().delete()
Resident.objects.all().delete()
Room.objects.all().delete()
User.objects.filter(username__in=[
    'owner_global', 'manager_royal', 'chef_royal', 'manager_elite', 'chef_elite'
]).delete()
PG.objects.filter(name__in=["Royal Palace PG", "Elite Living PG"]).delete()

# 1. Create PGs
print("Creating PGs...")
pg_royal = PG.objects.create(name="Royal Palace PG", address="100 Palace Road, Bangalore", capacity=50)
pg_elite = PG.objects.create(name="Elite Living PG", address="500 Tech Park Lane, Pune", capacity=30)

# 2. Create Users (Owner, Managers, Chefs)
print("Creating Users...")
owner = User.objects.create(
    username="owner_global",
    email="owner@pgpulse.com",
    role="OWNER",
    pg=pg_royal
)
owner.set_password(default_password)
owner.save()

manager_royal = User.objects.create(
    username="manager_royal",
    email="manager.royal@pgpulse.com",
    role="MANAGER",
    pg=pg_royal
)
manager_royal.set_password(default_password)
manager_royal.save()

chef_royal = User.objects.create(
    username="chef_royal",
    email="chef.royal@pgpulse.com",
    role="CHEF",
    pg=pg_royal
)
chef_royal.set_password(default_password)
chef_royal.save()

manager_elite = User.objects.create(
    username="manager_elite",
    email="manager.elite@pgpulse.com",
    role="MANAGER",
    pg=pg_elite
)
manager_elite.set_password(default_password)
manager_elite.save()

chef_elite = User.objects.create(
    username="chef_elite",
    email="chef.elite@pgpulse.com",
    role="CHEF",
    pg=pg_elite
)
chef_elite.set_password(default_password)
chef_elite.save()

# 3. Create Subscriptions
print("Creating Subscriptions...")
# Royal Palace -> Premium Plan
Subscription.objects.create(
    pg=pg_royal,
    plan="PREMIUM",
    status=Subscription.StatusType.ACTIVE,
    start_date=timezone.now(),
    end_date=timezone.now() + timedelta(days=30)
)
SubscriptionHistory.objects.create(
    pg=pg_royal,
    plan="PREMIUM",
    action=SubscriptionHistory.ActionType.PURCHASE,
    amount=7999.00,
    notes="Subscribed to Premium plan for Royal Palace PG."
)

# Elite Living -> Standard Plan
Subscription.objects.create(
    pg=pg_elite,
    plan="STANDARD",
    status=Subscription.StatusType.ACTIVE,
    start_date=timezone.now(),
    end_date=timezone.now() + timedelta(days=30)
)
SubscriptionHistory.objects.create(
    pg=pg_elite,
    plan="STANDARD",
    action=SubscriptionHistory.ActionType.PURCHASE,
    amount=3999.00,
    notes="Subscribed to Standard plan for Elite Living PG."
)

# 4. Create Rooms
print("Creating Rooms...")
# Royal Palace Rooms
r101_r = Room.objects.create(pg=pg_royal, room_number="101", floor=1, capacity=2)
r102_r = Room.objects.create(pg=pg_royal, room_number="102", floor=1, capacity=3)
r201_r = Room.objects.create(pg=pg_royal, room_number="201", floor=2, capacity=2)

# Elite Living Rooms
r101_e = Room.objects.create(pg=pg_elite, room_number="101", floor=1, capacity=2)
r102_e = Room.objects.create(pg=pg_elite, room_number="102", floor=1, capacity=2)

# 5. Create Residents
print("Creating Residents...")
# Royal Palace Residents (Active)
res1_r = Resident.objects.create(room=r101_r, name="Rahul Sharma", phone="9876543211", status="ACTIVE", joining_date=timezone.now().date() - timedelta(days=90))
res2_r = Resident.objects.create(room=r101_r, name="Amit Patel", phone="9876543212", status="ACTIVE", joining_date=timezone.now().date() - timedelta(days=60))
res3_r = Resident.objects.create(room=r102_r, name="Priya Nair", phone="9876543213", status="ACTIVE", joining_date=timezone.now().date() - timedelta(days=30))
res4_r = Resident.objects.create(room=r201_r, name="Sneha Gupta", phone="9876543214", status="ACTIVE", joining_date=timezone.now().date() - timedelta(days=15))

# Elite Living Residents (Active)
res1_e = Resident.objects.create(room=r101_e, name="Vikram Singh", phone="8888888881", status="ACTIVE", joining_date=timezone.now().date() - timedelta(days=45))
res2_e = Resident.objects.create(room=r102_e, name="Neha Joshi", phone="8888888882", status="ACTIVE", joining_date=timezone.now().date() - timedelta(days=10))

# Set face embeddings for Royal Palace residents (simulated vectors)
# All vectors must be length 512
res1_r.face_embedding = [0.1] * 512; res1_r.save()
res2_r.face_embedding = [0.2] * 512; res2_r.save()
res3_r.face_embedding = [0.3] * 512; res3_r.save()
res4_r.face_embedding = [0.4] * 512; res4_r.save()

# 6. Create Meals
print("Creating Meals...")
# Royal Palace Meals
breakfast_r = Meal.objects.create(pg=pg_royal, name="Breakfast Slot", time_slot="BREAKFAST")
lunch_r = Meal.objects.create(pg=pg_royal, name="Lunch Slot", time_slot="LUNCH")
dinner_r = Meal.objects.create(pg=pg_royal, name="Dinner Slot", time_slot="DINNER")

# Elite Living Meals
breakfast_e = Meal.objects.create(pg=pg_elite, name="Breakfast Slot", time_slot="BREAKFAST")
lunch_e = Meal.objects.create(pg=pg_elite, name="Lunch Slot", time_slot="LUNCH")
dinner_e = Meal.objects.create(pg=pg_elite, name="Dinner Slot", time_slot="DINNER")

# 7. Create InventoryItems
print("Creating Inventory Items...")
# Royal Palace inventory items
rice_r = InventoryItem.objects.create(pg=pg_royal, name="Rice", unit="kg", current_stock=50.0, minimum_stock=30.0)
dal_r = InventoryItem.objects.create(pg=pg_royal, name="Dal", unit="kg", current_stock=5.0, minimum_stock=15.0) # LOW STOCK
flour_r = InventoryItem.objects.create(pg=pg_royal, name="Flour", unit="kg", current_stock=2.0, minimum_stock=20.0) # LOW STOCK
milk_r = InventoryItem.objects.create(pg=pg_royal, name="Milk", unit="liters", current_stock=10.0, minimum_stock=10.0)
veg_r = InventoryItem.objects.create(pg=pg_royal, name="Vegetables", unit="kg", current_stock=25.0, minimum_stock=20.0)

# Elite Living inventory items
rice_e = InventoryItem.objects.create(pg=pg_elite, name="Rice", unit="kg", current_stock=15.0, minimum_stock=20.0) # LOW STOCK
dal_e = InventoryItem.objects.create(pg=pg_elite, name="Dal", unit="kg", current_stock=12.0, minimum_stock=10.0)
flour_e = InventoryItem.objects.create(pg=pg_elite, name="Flour", unit="kg", current_stock=8.0, minimum_stock=15.0) # LOW STOCK
milk_e = InventoryItem.objects.create(pg=pg_elite, name="Milk", unit="liters", current_stock=5.0, minimum_stock=5.0)
veg_e = InventoryItem.objects.create(pg=pg_elite, name="Vegetables", unit="kg", current_stock=10.0, minimum_stock=10.0)

# 8. Create ConsumptionRules
print("Creating Consumption Rules...")
# Royal Palace Rules
ConsumptionRule.objects.create(meal=breakfast_r, inventory_item=milk_r, quantity_per_person=0.25)
ConsumptionRule.objects.create(meal=breakfast_r, inventory_item=flour_r, quantity_per_person=0.1)
ConsumptionRule.objects.create(meal=lunch_r, inventory_item=rice_r, quantity_per_person=0.15)
ConsumptionRule.objects.create(meal=lunch_r, inventory_item=dal_r, quantity_per_person=0.08)
ConsumptionRule.objects.create(meal=dinner_r, inventory_item=rice_r, quantity_per_person=0.12)
ConsumptionRule.objects.create(meal=dinner_r, inventory_item=veg_r, quantity_per_person=0.2)

# Elite Living Rules
ConsumptionRule.objects.create(meal=breakfast_e, inventory_item=milk_e, quantity_per_person=0.2)
ConsumptionRule.objects.create(meal=lunch_e, inventory_item=rice_e, quantity_per_person=0.15)
ConsumptionRule.objects.create(meal=lunch_e, inventory_item=dal_e, quantity_per_person=0.08)
ConsumptionRule.objects.create(meal=dinner_e, inventory_item=flour_e, quantity_per_person=0.15)
ConsumptionRule.objects.create(meal=dinner_e, inventory_item=veg_e, quantity_per_person=0.2)

# 9. Create Menus & MenuItems
print("Creating Weekly Menu Schedules...")
# Royal Palace Menus (e.g. MONDAY & TUESDAY slots)
menu_r_mon_bf = Menu.objects.create(pg=pg_royal, meal_type="BREAKFAST", day_of_week="MONDAY")
MenuItem.objects.create(menu=menu_r_mon_bf, item_name="Poha & Milk")

menu_r_mon_lh = Menu.objects.create(pg=pg_royal, meal_type="LUNCH", day_of_week="MONDAY")
MenuItem.objects.create(menu=menu_r_mon_lh, item_name="Dal Tadka & Steamed Rice")

menu_r_mon_dn = Menu.objects.create(pg=pg_royal, meal_type="DINNER", day_of_week="MONDAY")
MenuItem.objects.create(menu=menu_r_mon_dn, item_name="Mix Veg Sabji & Rice")

# Elite Living Menus
menu_e_mon_bf = Menu.objects.create(pg=pg_elite, meal_type="BREAKFAST", day_of_week="MONDAY")
MenuItem.objects.create(menu=menu_e_mon_bf, item_name="Upma & Tea")

menu_e_mon_lh = Menu.objects.create(pg=pg_elite, meal_type="LUNCH", day_of_week="MONDAY")
MenuItem.objects.create(menu=menu_e_mon_lh, item_name="Jeera Rice & Dal Fry")

menu_e_mon_dn = Menu.objects.create(pg=pg_elite, meal_type="DINNER", day_of_week="MONDAY")
MenuItem.objects.create(menu=menu_e_mon_dn, item_name="Aloo Paratha")

# 10. Create MealAttendance Records
print("Creating Meal Attendance Logs...")
today = timezone.now().date()
yesterday = today - timedelta(days=1)

# Yesterday Attendance
MealAttendance.objects.create(resident=res1_r, meal_type="BREAKFAST", date=yesterday, timestamp=timezone.now() - timedelta(days=1, hours=12))
MealAttendance.objects.create(resident=res2_r, meal_type="BREAKFAST", date=yesterday, timestamp=timezone.now() - timedelta(days=1, hours=12))
MealAttendance.objects.create(resident=res3_r, meal_type="BREAKFAST", date=yesterday, timestamp=timezone.now() - timedelta(days=1, hours=12))
MealAttendance.objects.create(resident=res1_r, meal_type="LUNCH", date=yesterday, timestamp=timezone.now() - timedelta(days=1, hours=8))
MealAttendance.objects.create(resident=res2_r, meal_type="LUNCH", date=yesterday, timestamp=timezone.now() - timedelta(days=1, hours=8))

# Today Attendance
MealAttendance.objects.create(resident=res1_r, meal_type="BREAKFAST", date=today, timestamp=timezone.now() - timedelta(hours=4))
MealAttendance.objects.create(resident=res3_r, meal_type="BREAKFAST", date=today, timestamp=timezone.now() - timedelta(hours=4))
MealAttendance.objects.create(resident=res1_e, meal_type="BREAKFAST", date=today, timestamp=timezone.now() - timedelta(hours=4))

# 11. Create Face Recognition Scan Logs
print("Creating Face Recognition Scan Logs...")
# Matching scans
FaceScanLog.objects.create(
    resident=res1_r,
    confidence=0.92,
    attendance_type="ENTRY",
    status="SUCCESS"
)
FaceScanLog.objects.create(
    resident=res2_r,
    confidence=0.88,
    attendance_type="ENTRY",
    status="DUPLICATE"
)
FaceScanLog.objects.create(
    resident=res1_r,
    confidence=0.95,
    attendance_type="EXIT",
    status="SUCCESS"
)

# Unknown scan
FaceScanLog.objects.create(
    resident=None,
    confidence=0.42,
    attendance_type=None,
    status="UNKNOWN"
)

print("\n=== SAMPLE DATA POPULATED SUCCESSFULLY ===")
print(f"Credentials to login on frontend (password: {default_password}):")
print(" OWNER:   username: owner_global")
print(" MANAGER (Royal Palace): username: manager_royal")
print(" CHEF (Royal Palace):    username: chef_royal")
print(" MANAGER (Elite Living): username: manager_elite")
print(" CHEF (Elite Living):    username: chef_elite")
