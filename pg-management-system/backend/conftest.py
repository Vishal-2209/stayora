import pytest
from rest_framework.test import APIClient
from pgs.models import PG
from django.contrib.auth import get_user_model
from rest_framework_simplejwt.tokens import AccessToken
from billing.models import Subscription

@pytest.fixture
def api_client():
    return APIClient()

@pytest.fixture(autouse=True)
def _clear_cache():
    """Throttle windows and OTP resend cooldowns live in the cache. A suite
    that fires dozens of authenticated requests in seconds throttles itself
    once it runs fast enough — start every test with an empty cache instead
    of sleeping out the 60s window."""
    from django.core.cache import cache
    cache.clear()
    yield
    cache.clear()

@pytest.fixture
def test_pg(db):
    pg, _ = PG.objects.get_or_create(
        name="Royal Test PG",
        defaults={"address": "Test address", "capacity": 20}
    )
    Subscription.objects.update_or_create(
        pg=pg,
        defaults={"plan": "PREMIUM", "status": "ACTIVE"}
    )
    return pg

@pytest.fixture
def test_users(db, test_pg):
    User = get_user_model()

    owner, _ = User.objects.get_or_create(
        username="owner_test",
        defaults={"email": "owner@test.com", "role": "OWNER", "pg": test_pg}
    )
    owner.set_password("password123")
    owner.save()

    # test_pg is created before any user exists, so it has no owner yet. Without
    # this the ownership-scoped querysets (pg__owner=request.user) return nothing
    # and every owner-facing list test fails.
    test_pg.owner = owner
    test_pg.save()

    manager, _ = User.objects.get_or_create(
        username="manager_test",
        defaults={"email": "manager@test.com", "role": "MANAGER", "pg": test_pg}
    )
    manager.set_password("password123")
    manager.save()

    chef, _ = User.objects.get_or_create(
        username="chef_test",
        defaults={"email": "chef@test.com", "role": "CHEF", "pg": test_pg}
    )
    chef.set_password("password123")
    chef.save()

    return {
        'owner': owner,
        'manager': manager,
        'chef': chef
    }

@pytest.fixture
def auth_headers(test_users):
    tokens = {
        'owner': str(AccessToken.for_user(test_users['owner'])),
        'manager': str(AccessToken.for_user(test_users['manager'])),
        'chef': str(AccessToken.for_user(test_users['chef']))
    }
    
    def _headers(role):
        token = tokens.get(role)
        if token:
            return {"HTTP_AUTHORIZATION": f"Bearer {token}"}
        return {}
        
    return _headers
