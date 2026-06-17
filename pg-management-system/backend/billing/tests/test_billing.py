import pytest
from rest_framework import status
from django.utils import timezone
from billing.models import Subscription, SubscriptionHistory

@pytest.mark.django_db
def test_subscription_lifecycle_workflow(api_client, auth_headers, test_pg):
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

    # 2. Upgrade to STANDARD (should charge 3999.00)
    upgrade_data = {"pg_id": test_pg.id, "plan": "STANDARD"}
    response = api_client.post("/api/billing/subscription/upgrade/", upgrade_data, format="json", **manager_headers)
    assert response.status_code == status.HTTP_200_OK
    assert response.data["plan"] == "STANDARD"

    # 3. Renew STANDARD (should charge 3999.00)
    renew_data = {"pg_id": test_pg.id}
    response = api_client.post("/api/billing/subscription/renew/", renew_data, format="json", **manager_headers)
    assert response.status_code == status.HTTP_200_OK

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
