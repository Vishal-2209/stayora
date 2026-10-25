import hashlib
import hmac
from datetime import timedelta
from unittest.mock import MagicMock, patch

import pytest
from django.test import override_settings
from rest_framework import status
from django.utils import timezone
from billing.models import Subscription, SubscriptionHistory


def _pay_via_razorpay(api_client, headers, pg, payer_id, plan, amount_paise, order_id, payment_id):
    """Drive create-order → verify-payment against a mocked Razorpay client.

    Asserts the order is quoted at exactly `amount_paise`, then posts a
    signature computed the same way verify_payment does (HMAC-SHA256 of
    "order|payment" keyed with the secret set below).
    """
    rzp = MagicMock()
    rzp.order.create.return_value = {"id": order_id, "amount": amount_paise, "currency": "INR"}
    rzp.order.fetch.return_value = {
        "id": order_id,
        "status": "paid",
        "amount": amount_paise,
        "receipt": f"{payer_id}:{pg.id}:{plan}",
    }
    with override_settings(RAZORPAY_KEY_ID="rzp_test_key", RAZORPAY_KEY_SECRET="test_secret"):
        with patch("billing.views.razorpay.Client", return_value=rzp):
            response = api_client.post(
                "/api/billing/create-order/",
                {"pg_id": pg.id, "plan": plan},
                format="json", **headers,
            )
            assert response.status_code == status.HTTP_200_OK, response.data
            assert response.data["amount"] == amount_paise

            signature = hmac.new(
                b"test_secret",
                f"{order_id}|{payment_id}".encode("utf-8"),
                hashlib.sha256,
            ).hexdigest()
            response = api_client.post(
                "/api/billing/verify-payment/",
                {
                    "razorpay_order_id": order_id,
                    "razorpay_payment_id": payment_id,
                    "razorpay_signature": signature,
                },
                format="json", **headers,
            )
            assert response.status_code == status.HTTP_200_OK, response.data
            return response.data

@pytest.mark.django_db
def test_subscription_lifecycle_workflow(api_client, auth_headers, test_pg, test_users):
    """
    Test standard subscription lifecycle:
    1. Purchase BASIC (price = 0.00)
    2. Upgrade to STANDARD (price = 3999.00)
    3. Renew STANDARD (price = 3999.00)
    4. Downgrade to BASIC (price = 0.00)
    5. Cancel subscription
    6. Verify History log
    """
    manager_headers = auth_headers('manager')

    # Clean up previous subscriptions for this PG
    Subscription.objects.filter(pg=test_pg).delete()
    SubscriptionHistory.objects.filter(pg=test_pg).delete()

    # 1. Purchase BASIC
    purchase_data = {"pg_id": test_pg.id, "plan": "BASIC"}
    response = api_client.post("/api/billing/subscription/purchase/", purchase_data, format="json", **manager_headers)
    assert response.status_code == status.HTTP_201_CREATED
    assert response.data["plan"] == "BASIC"
    assert response.data["status"] == "ACTIVE"

    # 2. Upgrade to STANDARD (should charge 3999.00). The legacy /upgrade/
    #    endpoint now answers 402, so the plan change only happens after a
    #    verified Razorpay payment: difference from BASIC (₹0) = full ₹3,999.
    data = _pay_via_razorpay(
        api_client, manager_headers, test_pg, test_users['manager'].id,
        plan="STANDARD", amount_paise=399900,
        order_id="order_upgrade_1", payment_id="pay_upgrade_1",
    )
    assert data["subscription"]["plan"] == "STANDARD"

    # 3. Renew STANDARD (should charge 3999.00). A same-plan renewal is priced
    #    at the full plan amount — never ₹0 — and the free /renew/ endpoint
    #    refuses paid tiers with 402.
    data = _pay_via_razorpay(
        api_client, manager_headers, test_pg, test_users['manager'].id,
        plan="STANDARD", amount_paise=399900,
        order_id="order_renew_1", payment_id="pay_renew_1",
    )
    assert data["subscription"]["plan"] == "STANDARD"

    # 4. Downgrade to BASIC (charges 0)
    downgrade_data = {"pg_id": test_pg.id, "plan": "BASIC"}
    response = api_client.post("/api/billing/subscription/downgrade/", downgrade_data, format="json", **manager_headers)
    assert response.status_code == status.HTTP_200_OK
    assert response.data["plan"] == "BASIC"

    # 5. Cancel subscription
    cancel_data = {"pg_id": test_pg.id}
    response = api_client.post("/api/billing/subscription/cancel/", cancel_data, format="json", **manager_headers)
    assert response.status_code == status.HTTP_200_OK
    assert response.data["status"] == "CANCELLED"

    # 6. Verify History log
    response = api_client.get("/api/billing/subscription/history/", **manager_headers)
    assert response.status_code == status.HTTP_200_OK
    history = response.json()
    assert len(history) == 5

    # Check amounts and actions in order of insertion
    actions = [h["action"] for h in history]
    amounts = [float(h["amount"]) for h in history]

    # SimpleJWT returns in reverse chronological order or order in DB
    # The history list view query order is ordered by timestamp descending or not
    # Let's check the entries by sorting them
    history_sorted = sorted(history, key=lambda x: x["id"])
    assert history_sorted[0]["action"] == "PURCHASE"
    assert float(history_sorted[0]["amount"]) == 0.00

    assert history_sorted[1]["action"] == "UPGRADE"
    assert float(history_sorted[1]["amount"]) == 3999.00

    assert history_sorted[2]["action"] == "RENEW"
    assert float(history_sorted[2]["amount"]) == 3999.00

    assert history_sorted[3]["action"] == "DOWNGRADE"
    assert float(history_sorted[3]["amount"]) == 0.00

    assert history_sorted[4]["action"] == "CANCEL"
    assert float(history_sorted[4]["amount"]) == 0.00


@pytest.mark.django_db
def test_renew_endpoint_only_extends_the_free_tier(api_client, auth_headers, test_pg):
    """The legacy /renew/ endpoint may only extend BASIC for free. Paid tiers
    must be refused with 402 so they renew through Razorpay instead of getting
    30 free days."""
    manager_headers = auth_headers('manager')

    Subscription.objects.filter(pg=test_pg).delete()
    SubscriptionHistory.objects.filter(pg=test_pg).delete()

    # Paid tier → refused, subscription untouched.
    sub = Subscription.objects.create(pg=test_pg, plan="STANDARD", end_date=timezone.now() + timedelta(days=10))
    end_before = sub.end_date
    response = api_client.post("/api/billing/subscription/renew/", {"pg_id": test_pg.id}, format="json", **manager_headers)
    assert response.status_code == status.HTTP_402_PAYMENT_REQUIRED
    sub.refresh_from_db()
    assert sub.end_date == end_before

    # BASIC → free 30-day extension allowed.
    Subscription.objects.filter(pg=test_pg).update(plan="BASIC")
    response = api_client.post("/api/billing/subscription/renew/", {"pg_id": test_pg.id}, format="json", **manager_headers)
    assert response.status_code == status.HTTP_200_OK
    sub.refresh_from_db()
    assert sub.is_active
    assert SubscriptionHistory.objects.filter(pg=test_pg, action="RENEW").count() == 1


@pytest.mark.django_db
def test_paid_changes_must_go_through_checkout(api_client, auth_headers, test_pg, test_users):
    """Upgrades and paid first-purchases must never be free: the legacy
    endpoints refuse them with 402 and leave the database untouched, while the
    free Basic plan keeps working without a gateway."""
    manager_headers = auth_headers('manager')

    Subscription.objects.filter(pg=test_pg).delete()
    SubscriptionHistory.objects.filter(pg=test_pg).delete()

    # Paid first-purchase → 402, and no subscription row may appear.
    response = api_client.post(
        "/api/billing/subscription/purchase/",
        {"pg_id": test_pg.id, "plan": "PREMIUM"},
        format="json", **manager_headers,
    )
    assert response.status_code == status.HTTP_402_PAYMENT_REQUIRED
    assert not Subscription.objects.filter(pg=test_pg).exists()

    # Free first-purchase (BASIC) still works with no gateway involved.
    response = api_client.post(
        "/api/billing/subscription/purchase/",
        {"pg_id": test_pg.id, "plan": "BASIC"},
        format="json", **manager_headers,
    )
    assert response.status_code == status.HTTP_201_CREATED
    assert response.data["plan"] == "BASIC"

    # Upgrade BASIC → STANDARD → 402, plan untouched.
    response = api_client.post(
        "/api/billing/subscription/upgrade/",
        {"pg_id": test_pg.id, "plan": "STANDARD"},
        format="json", **manager_headers,
    )
    assert response.status_code == status.HTTP_402_PAYMENT_REQUIRED
    assert Subscription.objects.get(pg=test_pg).plan == "BASIC"
    # The refused upgrade must not have written an UPGRADE entry either
    # (the only history so far is the free Basic purchase).
    assert not SubscriptionHistory.objects.filter(
        pg=test_pg, action=SubscriptionHistory.ActionType.UPGRADE
    ).exists()

    # The checkout flow itself still prices that same upgrade correctly.
    data = _pay_via_razorpay(
        api_client, manager_headers, test_pg, test_users['manager'].id,
        plan="STANDARD", amount_paise=399900,
        order_id="order_upgrade_paid", payment_id="pay_upgrade_paid",
    )
    assert data["subscription"]["plan"] == "STANDARD"


@pytest.mark.django_db
def test_subscription_generic_crud_is_read_only(api_client, auth_headers, test_pg, test_users):
    """The generic collection endpoints are gone: a plan/status must only be
    reachable through an action that charges (or the free BASIC path).

    POST would mint an arbitrary plan, PATCH would flip another property's
    row to PREMIUM, DELETE would erase the billing record — none may route.
    """
    sub = Subscription.objects.get(pg=test_pg)
    owner_headers = auth_headers('owner')
    assert sub.plan == "PREMIUM"  # the fixture's plan, which PATCH must not move

    create = api_client.post(
        "/api/billing/subscription/",
        {"pg": test_pg.id, "plan": "BASIC", "status": "ACTIVE"},
        format="json", **owner_headers,
    )
    assert create.status_code == status.HTTP_405_METHOD_NOT_ALLOWED
    assert Subscription.objects.filter(pg=test_pg).count() == 1

    # Ask for the free tier; a 405 means the downgrade never landed.
    update = api_client.patch(
        f"/api/billing/subscription/{sub.id}/",
        {"plan": "BASIC", "status": "CANCELLED"},
        format="json", **owner_headers,
    )
    assert update.status_code == status.HTTP_405_METHOD_NOT_ALLOWED
    sub.refresh_from_db()
    assert sub.plan == "PREMIUM"
    assert sub.status == "ACTIVE"

    delete = api_client.delete(
        f"/api/billing/subscription/{sub.id}/", **owner_headers,
    )
    assert delete.status_code == status.HTTP_405_METHOD_NOT_ALLOWED
    assert Subscription.objects.filter(pk=sub.pk).exists()
