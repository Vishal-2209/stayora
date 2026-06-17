import pytest
from rest_framework import status
from django.utils import timezone
from pgs.models import Room
from residents.models import Resident
from meals.models import Meal, Menu, MenuItem
from inventory.models import InventoryItem, ConsumptionRule, PurchaseSuggestion

@pytest.fixture
def setup_inventory_data(db, test_pg):
    # Create Room & active Resident to count for consumption
    room = Room.objects.create(pg=test_pg, room_number="101-INV", floor=1, capacity=2)
    Resident.objects.create(
        room=room,
        name="Rahul Inventory",
        phone="1234567890",
        joining_date=timezone.now().date(),
        status="ACTIVE"
    )

    # Create InventoryItems
    rice = InventoryItem.objects.create(pg=test_pg, name="Rice", unit="kg", current_stock=2.0, minimum_stock=10.0)
    dal = InventoryItem.objects.create(pg=test_pg, name="Dal", unit="kg", current_stock=1.0, minimum_stock=5.0)

    # Create Meal
    meal = Meal.objects.create(pg=test_pg, name="Breakfast Slot", time_slot="BREAKFAST")

    # Create ConsumptionRules
    ConsumptionRule.objects.create(meal=meal, inventory_item=rice, quantity_per_person=0.2)
    ConsumptionRule.objects.create(meal=meal, inventory_item=dal, quantity_per_person=0.1)

    # Create Menu and MenuItem to make slot active
    menu = Menu.objects.create(pg=test_pg, meal_type="BREAKFAST", day_of_week="MONDAY")
    MenuItem.objects.create(menu=menu, item_name="Rice Dal Mix")

    return {
        "rice": rice,
        "dal": dal,
        "meal": meal,
        "menu": menu
    }

@pytest.mark.django_db
def test_inventory_item_crud(api_client, auth_headers, test_pg):
    """
    Verify CRUD operations for InventoryItem.
    """
    owner_headers = auth_headers('owner')

    # 1. Create
    data = {
        "pg": test_pg.id,
        "name": "Milk",
        "unit": "liters",
        "current_stock": 10.0,
        "minimum_stock": 5.0
    }
    response = api_client.post("/api/inventory/items/", data, format="json", **owner_headers)
    assert response.status_code == status.HTTP_201_CREATED
    item_id = response.data["id"]

    # 2. List
    response = api_client.get("/api/inventory/items/", **owner_headers)
    assert response.status_code == status.HTTP_200_OK
    assert any(x["name"] == "Milk" for x in response.data)

    # 3. Update
    update_data = {"current_stock": 12.0}
    response = api_client.patch(f"/api/inventory/items/{item_id}/", update_data, format="json", **owner_headers)
    assert response.status_code == status.HTTP_200_OK
    assert response.data["current_stock"] == 12.0

    # 4. Delete
    response = api_client.delete(f"/api/inventory/items/{item_id}/", **owner_headers)
    assert response.status_code == status.HTTP_204_NO_CONTENT

@pytest.mark.django_db
def test_food_requirements_endpoint(api_client, auth_headers, test_pg, setup_inventory_data):
    """
    Verify the food requirements endpoint.
    - With meal_id: Returns predicted requirements.
    - Without meal_id: Returns weekly menu requirements formatted with units.
    """
    chef_headers = auth_headers('chef')
    meal = setup_inventory_data["meal"]

    # 1. With meal_id
    response = api_client.get(f"/api/inventory/requirements/?pg_id={test_pg.id}&meal_id={meal.id}", **chef_headers)
    assert response.status_code == status.HTTP_200_OK
    assert response.data["meal_name"] == "Breakfast Slot"
    assert "requirements" in response.data
    # Headcount should be 0 because we didn't log any daily breakfast log in today's log,
    # but the structure is verified.

    # 2. Without meal_id (Weekly menu requirements)
    response = api_client.get(f"/api/inventory/requirements/?pg_id={test_pg.id}", **chef_headers)
    assert response.status_code == status.HTTP_200_OK
    data = response.json()
    assert "rice" in data
    assert "dal" in data
    # 1 active resident * 1 active slot (MONDAY BREAKFAST) * 0.2 kg = 0.2 kg
    assert data["rice"] == "0.2 kg"
    assert data["dal"] == "0.1 kg"

@pytest.mark.django_db
def test_purchase_suggestions_endpoint(api_client, auth_headers, test_pg, setup_inventory_data):
    """
    Verify get_purchase_suggestions:
    - Recalculates requirements against current stock
    - Clears previous suggestions for the PG
    - Generates new PurchaseSuggestion records
    """
    chef_headers = auth_headers('chef')
    rice = setup_inventory_data["rice"]
    dal = setup_inventory_data["dal"]

    # Trigger suggestions by adjusting current stock to be low
    rice.current_stock = 0.05
    rice.save()
    dal.current_stock = 0.02
    dal.save()

    # Pre-create a stale suggestion to verify deletion
    PurchaseSuggestion.objects.create(
        item=rice,
        required_quantity=5.0,
        shortage_quantity=4.95
    )

    response = api_client.get(f"/api/inventory/purchase-suggestions/?pg_id={test_pg.id}", **chef_headers)
    assert response.status_code == status.HTTP_200_OK
    suggestions = response.json()

    # Stale suggestion deleted, new ones populated (Rice and Dal)
    assert len(suggestions) == 2
    for sug in suggestions:
        if sug["item_name"] == "Rice":
            assert sug["required_quantity"] == 0.2
            assert sug["shortage_quantity"] == 0.15 # 0.2 - 0.05
        elif sug["item_name"] == "Dal":
            assert sug["required_quantity"] == 0.1
            assert sug["shortage_quantity"] == 0.08 # 0.1 - 0.02
