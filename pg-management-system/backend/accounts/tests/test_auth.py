import pytest
from rest_framework import status

@pytest.mark.django_db
def test_jwt_login_success(api_client, test_users):
    """
    Test that a valid user can log in and receive access/refresh tokens.
    """
    data = {
        "username": "manager_test",
        "password": "password123"
    }
    url = "/api/login/"
    response = api_client.post(url, data, format="json")
    
    assert response.status_code == status.HTTP_200_OK
    assert "access" in response.data
    assert "refresh" in response.data

@pytest.mark.django_db
def test_jwt_login_invalid_credentials(api_client, test_users):
    """
    Test that invalid credentials fail to log in.
    """
    data = {
        "username": "manager_test",
        "password": "wrong_password"
    }
    url = "/api/login/"
    response = api_client.post(url, data, format="json")
    
    assert response.status_code == status.HTTP_401_UNAUTHORIZED

@pytest.mark.django_db
def test_jwt_token_refresh(api_client, test_users):
    """
    Test that a valid refresh token yields a new access token.
    """
    login_data = {
        "username": "manager_test",
        "password": "password123"
    }
    login_response = api_client.post("/api/login/", login_data, format="json")
    refresh_token = login_response.data["refresh"]
    
    url = "/api/refresh/"
    refresh_data = {
        "refresh": refresh_token
    }
    response = api_client.post(url, refresh_data, format="json")
    
    assert response.status_code == status.HTTP_200_OK
    assert "access" in response.data

@pytest.mark.django_db
def test_unauthenticated_request_fails(api_client):
    """
    Test that accessing a protected endpoint without auth returns 401.
    """
    url = "/api/residents/"
    response = api_client.get(url)
    assert response.status_code == status.HTTP_401_UNAUTHORIZED


@pytest.mark.django_db
def test_register_ignores_client_supplied_role(api_client):
    """Sign-up always creates an OWNER.

    The body used to pick the role, so anyone could POST role=STAFF (or
    CHEF) at registration and land inside a property's staff-only surface.
    """
    data = {
        "username": "role_sneak",
        "email": "sneak@example.com",
        "password": "x-NotARealPass-1",
        "role": "MANAGER",
    }
    response = api_client.post("/api/register/", data, format="json")

    assert response.status_code == status.HTTP_201_CREATED
    from django.contrib.auth import get_user_model
    user = get_user_model().objects.get(username="role_sneak")
    assert user.role == "OWNER"


@pytest.mark.django_db
def test_staff_cannot_be_assigned_to_a_foreign_property(api_client, auth_headers, test_pg, db):
    """The create payload's `pg` used to be trusted as-is, filing created
    staff inside someone else's property — and `pg` is exactly what pins a
    manager/chef to their data (audit H3)."""
    from django.contrib.auth import get_user_model as _gum
    from pgs.models import PG

    victim_owner = _gum().objects.create_user(
        username="victim_h3", email="victim_h3@example.com",
        password="password123", role="OWNER",
    )
    victim_pg = PG.objects.create(
        name="Victim H3 PG", address="Foreign lane", capacity=4, owner=victim_owner
    )

    response = api_client.post(
        "/api/staff/",
        {
            "username": "sneaky_staff",
            "email": "sneaky@example.com",
            "password": "x-NotARealPass-1",
            "role": "MANAGER",
            "pg": victim_pg.id,
        },
        format="json",
        **auth_headers("owner"),
    )

    assert response.status_code == status.HTTP_403_FORBIDDEN
    assert not _gum().objects.filter(username="sneaky_staff").exists()


@pytest.mark.django_db
def test_staff_can_be_assigned_to_own_property(api_client, auth_headers, test_pg, test_users):
    """The legitimate path — an owner staffing their own property — works."""
    response = api_client.post(
        "/api/staff/",
        {
            "username": "own_staff_ok",
            "email": "own_staff@example.com",
            "password": "x-NotARealPass-1",
            "role": "CHEF",
            "pg": test_pg.id,
        },
        format="json",
        **auth_headers("owner"),
    )

    assert response.status_code == status.HTTP_201_CREATED


@pytest.mark.django_db
def test_staff_cannot_be_moved_to_a_foreign_property(api_client, auth_headers, test_pg, test_users, db):
    """PUT carrying a foreign pg must bounce too — the gap was on update as
    well as create."""
    from django.contrib.auth import get_user_model as _gum
    from pgs.models import PG

    victim_owner = _gum().objects.create_user(
        username="victim_h3b", email="victim_h3b@example.com",
        password="password123", role="OWNER",
    )
    victim_pg = PG.objects.create(
        name="Victim H3B PG", address="Foreign lane 2", capacity=4, owner=victim_owner
    )
    created = api_client.post(
        "/api/staff/",
        {
            "username": "mover_staff",
            "email": "mover@example.com",
            "password": "x-NotARealPass-1",
            "role": "MANAGER",
            "pg": test_pg.id,
        },
        format="json",
        **auth_headers("owner"),
    )
    assert created.status_code == status.HTTP_201_CREATED

    response = api_client.put(
        f"/api/staff/{created.data['id']}/",
        {
            "username": "mover_staff",
            "email": "mover@example.com",
            "first_name": "", "last_name": "",
            "role": "MANAGER",
            "pg": victim_pg.id,
        },
        format="json",
        **auth_headers("owner"),
    )

    assert response.status_code == status.HTTP_403_FORBIDDEN
    user = _gum().objects.get(username="mover_staff")
    assert user.pg_id == test_pg.id
