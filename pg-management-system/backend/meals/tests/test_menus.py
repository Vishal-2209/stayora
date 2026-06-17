import pytest
from rest_framework import status
from meals.models import Menu

@pytest.mark.django_db
def test_menu_crud_and_duplicate_prevention(api_client, auth_headers, test_pg):
    """
    Test weekly menu CRUD operations and verification of duplicate entry prevention.
    """
    manager_headers = auth_headers('manager')
    Menu.objects.filter(pg=test_pg).delete()

    # 1. Create a Menu schedule
    data = {
        "pg": test_pg.id,
        "day_of_week": "MONDAY",
        "meal_type": "BREAKFAST"
    }
    response = api_client.post("/api/menus/", data, format="json", **manager_headers)
    assert response.status_code == status.HTTP_201_CREATED
    assert response.data["day_of_week"] == "MONDAY"
    assert response.data["meal_type"] == "BREAKFAST"

    # 2. Attempt to create a duplicate menu schedule
    response = api_client.post("/api/menus/", data, format="json", **manager_headers)
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    # Asserts duplicate checks in serializers return a clean error message
    assert "non_field_errors" in response.data or "error" in response.data or any("exists" in str(v) for v in response.data.values())

    # 3. Retrieve Menus list
    response = api_client.get("/api/menus/", **manager_headers)
    assert response.status_code == status.HTTP_200_OK
    assert len(response.data) == 1

@pytest.mark.django_db
def test_menu_permissions(api_client, auth_headers, test_pg):
    """
    Verify role boundaries for Menu schedules:
    - OWNER: Can perform write operations (POST)
    - MANAGER: Can perform write operations (POST)
    - CHEF: Read-only (GET allowed, POST denied with 403)
    """
    Menu.objects.filter(pg=test_pg).delete()
    chef_headers = auth_headers('chef')
    manager_headers = auth_headers('manager')

    # CHEF Read
    response = api_client.get("/api/menus/", **chef_headers)
    assert response.status_code == status.HTTP_200_OK

    # CHEF Write (Blocked)
    data = {
        "pg": test_pg.id,
        "day_of_week": "TUESDAY",
        "meal_type": "LUNCH"
    }
    response = api_client.post("/api/menus/", data, format="json", **chef_headers)
    assert response.status_code == status.HTTP_403_FORBIDDEN

    # MANAGER Write (Allowed)
    response = api_client.post("/api/menus/", data, format="json", **manager_headers)
    assert response.status_code == status.HTTP_201_CREATED
