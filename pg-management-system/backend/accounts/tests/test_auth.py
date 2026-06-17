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
