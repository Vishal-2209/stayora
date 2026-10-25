import hashlib
import hmac
import logging

import razorpay
from razorpay.errors import BadRequestError, GatewayError, ServerError

from rest_framework import viewsets, status
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.conf import settings
from django.utils import timezone
from datetime import timedelta
from decimal import Decimal

from pgs.models import PG
from core.permissions import IsOwnerOrManager
from .models import Subscription, SubscriptionHistory
from .serializers import SubscriptionSerializer, SubscriptionHistorySerializer


def _require_pg_access(user, pg):
    """Block cross-tenant access. Owners reach only their own PGs; staff reach
    only the PG they are assigned to. Returns an error Response or None."""
    if user.role == 'OWNER':
        if pg.owner_id != user.id:
            return Response({"error": "You do not have access to this PG."},
                            status=status.HTTP_403_FORBIDDEN)
    elif pg.id != user.pg_id:
        return Response({"error": "You do not have access to this PG."},
                        status=status.HTTP_403_FORBIDDEN)
    return None


class SubscriptionViewSet(viewsets.ReadOnlyModelViewSet):
    """Read-only collection plus explicit lifecycle actions.

    A subscription's plan/status/dates change only through purchase,
    upgrade, downgrade, renew and cancel — the four paid ones charge via
    Razorpay first. The generic create/update/delete of a ModelViewSet
    would have been a payment bypass (PATCH status=ACTIVE, or plan=PREMIUM
    for free) and DELETE erases the billing record, so the mixins go.
    """
    serializer_class = SubscriptionSerializer
    permission_classes = [IsAuthenticated, IsOwnerOrManager]

    def get_queryset(self):
        user = self.request.user
        queryset = Subscription.objects.select_related('pg').all()
        if user.role == 'OWNER':
            return queryset.filter(pg__owner=user)
        return queryset.filter(pg_id=user.pg_id)

    @action(detail=False, methods=['get'], url_path='history')
    def history(self, request):
        user = request.user
        queryset = SubscriptionHistory.objects.select_related('pg').all().order_by('-timestamp')
        if user.role == 'OWNER':
            queryset = queryset.filter(pg__owner=user)
        else:
            queryset = queryset.filter(pg_id=user.pg_id)
        serializer = SubscriptionHistorySerializer(queryset, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['post'], url_path='purchase')
    def purchase(self, request):
        pg_id = request.data.get('pg_id')
        plan = request.data.get('plan')

        user = request.user
        if user.role != 'OWNER':
            pg_id = user.pg_id

        if not pg_id or not plan:
            return Response({"error": "pg_id and plan are required."}, status=400)

        if plan not in Subscription.PlanType.values:
            return Response({"error": f"Invalid plan. Choose from {Subscription.PlanType.values}."}, status=400)

        try:
            pg = PG.objects.get(id=pg_id)
        except PG.DoesNotExist:
            return Response({"error": "PG not found."}, status=404)

        denied = _require_pg_access(user, pg)
        if denied:
            return denied

        if Subscription.objects.filter(pg=pg).exists():
            return Response({"error": "Subscription already exists for this PG. Use upgrade/downgrade instead."}, status=400)

        if plan != 'BASIC':
            # A paid first-purchase must never be free: it runs through
            # Razorpay (create-order → checkout → verify-payment), where a
            # subscription with no row is priced at the full plan amount.
            return Response(
                {"error": "Paid plans must be purchased through checkout: POST /api/billing/create-order/ with the plan."},
                status=status.HTTP_402_PAYMENT_REQUIRED,
            )

        prices = {'BASIC': 0.00, 'STANDARD': 3999.00, 'PREMIUM': 7999.00}
        amount = Decimal(str(prices.get(plan, 0.00)))

        end_date = timezone.now() + timedelta(days=30)
        subscription = Subscription.objects.create(
            pg=pg,
            plan=plan,
            status=Subscription.StatusType.ACTIVE,
            start_date=timezone.now(),
            end_date=end_date
        )

        SubscriptionHistory.objects.create(
            pg=pg,
            plan=plan,
            action=SubscriptionHistory.ActionType.PURCHASE,
            amount=amount,
            notes="Initial purchase of plan."
        )

        serializer = self.get_serializer(subscription)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['post'], url_path='upgrade')
    def upgrade(self, request):
        """Paid tiers only change through checkout (create-order → Razorpay →
        verify-payment). This endpoint validates the request and then refuses
        it with 402: no verified payment, no upgrade."""
        plan = request.data.get('plan')
        user = request.user

        pg_id = request.user.pg_id if user.role != 'OWNER' else request.data.get('pg_id')

        if not pg_id or not plan:
            return Response({"error": "pg_id and plan are required."}, status=400)

        if plan not in Subscription.PlanType.values:
            return Response({"error": f"Invalid plan. Choose from {Subscription.PlanType.values}."}, status=400)

        try:
            pg = PG.objects.get(id=pg_id)
        except PG.DoesNotExist:
            return Response({"error": "PG not found."}, status=404)

        denied = _require_pg_access(user, pg)
        if denied:
            return denied

        try:
            subscription = Subscription.objects.select_related('pg').get(pg=pg)
        except Subscription.DoesNotExist:
            return Response({"error": "No subscription found for this PG."}, status=404)

        plan_rank = {'BASIC': 1, 'STANDARD': 2, 'PREMIUM': 3}
        current_rank = plan_rank.get(subscription.plan, 0)
        new_rank = plan_rank.get(plan, 0)

        if new_rank <= current_rank:
            return Response({"error": "New plan must be a higher tier for upgrade. Use downgrade if switching to a lower tier."}, status=400)

        # Every upgrade carries a positive price difference, so the plan must
        # never change here: create-order prices it, Razorpay collects it, and
        # verify-payment applies it in _apply_verified_plan.
        return Response(
            {"error": "Upgrades are paid: POST /api/billing/create-order/ with the target plan."},
            status=status.HTTP_402_PAYMENT_REQUIRED,
        )

    @action(detail=False, methods=['post'], url_path='downgrade')
    def downgrade(self, request):
        plan = request.data.get('plan')
        user = request.user

        pg_id = request.user.pg_id if user.role != 'OWNER' else request.data.get('pg_id')

        if not pg_id or not plan:
            return Response({"error": "pg_id and plan are required."}, status=400)

        if plan not in Subscription.PlanType.values:
            return Response({"error": f"Invalid plan. Choose from {Subscription.PlanType.values}."}, status=400)

        try:
            pg = PG.objects.get(id=pg_id)
        except PG.DoesNotExist:
            return Response({"error": "PG not found."}, status=404)

        denied = _require_pg_access(user, pg)
        if denied:
            return denied

        try:
            subscription = Subscription.objects.select_related('pg').get(pg=pg)
        except Subscription.DoesNotExist:
            return Response({"error": "No subscription found for this PG."}, status=404)

        plan_rank = {'BASIC': 1, 'STANDARD': 2, 'PREMIUM': 3}
        current_rank = plan_rank.get(subscription.plan, 0)
        new_rank = plan_rank.get(plan, 0)

        if new_rank >= current_rank:
            return Response({"error": "New plan must be a lower tier for downgrade. Use upgrade if switching to a higher tier."}, status=400)

        old_plan = subscription.plan
        subscription.plan = plan
        subscription.save()

        SubscriptionHistory.objects.create(
            pg=subscription.pg,
            plan=plan,
            action=SubscriptionHistory.ActionType.DOWNGRADE,
            amount=Decimal('0.00'),
            notes=f"Downgraded from {old_plan} to {plan}."
        )

        serializer = self.get_serializer(subscription)
        return Response(serializer.data)

    @action(detail=False, methods=['post'], url_path='renew')
    def renew(self, request):
        """Free 30-day extension for the BASIC tier only.

        Paid tiers must never be extended here: they renew through Razorpay
        (create-order → checkout → verify-payment), which charges the full
        plan price and extends the same subscription in _apply_verified_plan.
        """
        user = request.user
        pg_id = request.user.pg_id if user.role != 'OWNER' else request.data.get('pg_id')

        if not pg_id:
            return Response({"error": "pg_id is required."}, status=400)

        try:
            pg = PG.objects.get(id=pg_id)
        except PG.DoesNotExist:
            return Response({"error": "PG not found."}, status=404)

        denied = _require_pg_access(user, pg)
        if denied:
            return denied

        try:
            subscription = Subscription.objects.select_related('pg').get(pg=pg)
        except Subscription.DoesNotExist:
            return Response({"error": "No subscription found for this PG. Please purchase first."}, status=404)

        if subscription.plan != 'BASIC':
            return Response(
                {"error": "Paid plans renew through checkout: POST /api/billing/create-order/ with your current plan."},
                status=status.HTTP_402_PAYMENT_REQUIRED,
            )

        base_date = max(subscription.end_date or timezone.now(), timezone.now())
        subscription.end_date = base_date + timedelta(days=30)
        subscription.status = Subscription.StatusType.ACTIVE
        subscription.save()

        SubscriptionHistory.objects.create(
            pg=subscription.pg,
            plan=subscription.plan,
            action=SubscriptionHistory.ActionType.RENEW,
            amount=Decimal('0.00'),
            notes=f"Renewed plan {subscription.plan} for another 30 days."
        )

        serializer = self.get_serializer(subscription)
        return Response(serializer.data)

    @action(detail=False, methods=['post'], url_path='cancel')
    def cancel(self, request):
        user = request.user
        pg_id = request.user.pg_id if user.role != 'OWNER' else request.data.get('pg_id')

        if not pg_id:
            return Response({"error": "pg_id is required."}, status=400)

        try:
            pg = PG.objects.get(id=pg_id)
        except PG.DoesNotExist:
            return Response({"error": "PG not found."}, status=404)

        denied = _require_pg_access(user, pg)
        if denied:
            return denied

        try:
            subscription = Subscription.objects.select_related('pg').get(pg=pg)
        except Subscription.DoesNotExist:
            return Response({"error": "No subscription found for this PG."}, status=404)

        subscription.status = Subscription.StatusType.CANCELLED
        subscription.save()

        SubscriptionHistory.objects.create(
            pg=subscription.pg,
            plan=subscription.plan,
            action=SubscriptionHistory.ActionType.CANCEL,
            amount=Decimal('0.00'),
            notes="Subscription cancelled."
        )

        serializer = self.get_serializer(subscription)
        return Response(serializer.data)


# ─── Razorpay Standard Checkout ──────────────────────────────────────────────
# Every price is derived on the server from this table: the client never
# tells us what to charge.

PLAN_PRICES_PAISE = {
    'BASIC': 0,               # free tier, no gateway involved
    'STANDARD': 3999 * 100,   # ₹3,999  → 399900 paise
    'PREMIUM': 7999 * 100,    # ₹7,999  → 799900 paise
}
PLAN_RANK = {'BASIC': 1, 'STANDARD': 2, 'PREMIUM': 3}
MIN_ORDER_PAISE = 100          # Razorpay refuses anything below this

logger = logging.getLogger(__name__)


def _razorpay_client():
    """Client built from env-backed settings, or None when not configured."""
    if not (settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET):
        return None
    return razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))


def _is_auth_error(exc):
    """The Razorpy SDK has no dedicated auth exception: it reports bad
    credentials as GatewayError/ServerError carrying the description. We sniff
    it so we can answer 401 (bad keys) instead of a generic 500."""
    msg = str(exc).lower()
    return ('auth' in msg) or ('key' in msg) or ('credential' in msg) or ('401' in msg)


def _billable_pg(user, pg_id):
    """Return (pg, error_response): `pg` only when the caller may bill for it."""
    if not pg_id:
        return None, Response({"error": "pg_id is required."}, status=status.HTTP_400_BAD_REQUEST)
    try:
        pg = PG.objects.get(id=pg_id)
    except PG.DoesNotExist:
        return None, Response({"error": "PG not found."}, status=status.HTTP_404_NOT_FOUND)

    allowed = pg.owner_id == user.id if user.role == 'OWNER' else pg.id == user.pg_id
    if not allowed:
        return None, Response({"error": "You do not have access to this PG."}, status=status.HTTP_403_FORBIDDEN)
    return pg, None


def _amount_due_paise(pg, plan):
    """Full price for a new plan and for a renewal of the current one, the
    difference for an upgrade, 0 to downgrade."""
    target = PLAN_PRICES_PAISE.get(plan, 0)
    sub = Subscription.objects.filter(pg=pg).first()
    if sub is not None and sub.plan == plan:
        # Renewal: another 30 days of the same tier costs its full price.
        # Pricing it as a "difference" (₹0) is what kept the renew button
        # from ever reaching the gateway.
        return target
    current = PLAN_PRICES_PAISE.get(sub.plan, 0) if sub else 0
    return max(target - current, 0)


def _apply_verified_plan(pg, plan, charged_paise, order_id):
    """Move the subscription to `plan` and record history. Only ever called
    after the payment signature has already been verified."""
    now = timezone.now()
    sub = Subscription.objects.filter(pg=pg).first()

    if sub is None:
        sub = Subscription(
            pg=pg, plan=plan, status=Subscription.StatusType.ACTIVE,
            start_date=now, end_date=now + timedelta(days=30),
        )
        action_type = SubscriptionHistory.ActionType.PURCHASE
        note = "Paid via Razorpay."
    elif sub.plan != plan:
        old = sub.plan
        sub.plan = plan
        sub.status = Subscription.StatusType.ACTIVE
        action_type = (
            SubscriptionHistory.ActionType.UPGRADE
            if PLAN_RANK[plan] > PLAN_RANK[old]
            else SubscriptionHistory.ActionType.DOWNGRADE
        )
        note = f"Paid via Razorpay: changed from {old} to {plan}."
    else:
        sub.status = Subscription.StatusType.ACTIVE
        sub.end_date = max(sub.end_date or now, now) + timedelta(days=30)
        action_type = SubscriptionHistory.ActionType.RENEW
        note = "Paid via Razorpay: renewed for 30 days."

    sub.save()

    SubscriptionHistory.objects.create(
        pg=pg,
        plan=plan,
        action=action_type,
        amount=Decimal(charged_paise) / Decimal(100),  # paise → rupees for display
        notes=f"{note} Order {order_id}.",
    )
    return sub


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_order(request):
    """STEP 1: create the Razorpay order.

    Body: { "pg_id": <int>, "plan": "STANDARD" | "PREMIUM" }
    Returns: { "order_id", "amount" (paise), "currency" }

    `plan` equal to the stored subscription plan means a renewal: it is
    charged the full plan price, not ₹0 (see _amount_due_paise).
    """
    plan = request.data.get('plan')
    if plan not in PLAN_PRICES_PAISE:
        return Response(
            {"error": f"Invalid plan. Choose from {list(PLAN_PRICES_PAISE)}."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    user = request.user
    pg_id = user.pg_id if user.role != 'OWNER' else request.data.get('pg_id')
    pg, error = _billable_pg(user, pg_id)
    if error:
        return error

    amount = _amount_due_paise(pg, plan)
    if amount == 0:
        return Response(
            {"error": "There is nothing to pay for this plan change."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if amount < MIN_ORDER_PAISE:
        return Response(
            {"error": f"Amount must be at least {MIN_ORDER_PAISE} paise."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    client = _razorpay_client()
    if client is None:
        logger.error("Razorpay is not configured: set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.")
        return Response(
            {"error": "Payment gateway is not configured."},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    # The receipt is read back during verification, so pg/plan come from
    # Razorpay (server-side truth) instead of trusting the browser.
    receipt = f"{user.id}:{pg.id}:{plan}"

    try:
        order = client.order.create({
            "amount": amount,
            "currency": settings.RAZORPAY_CURRENCY,
            "receipt": receipt,
            "notes": {"user_id": str(user.id), "pg_id": str(pg.id), "plan": plan},
        })
    except (BadRequestError, GatewayError, ServerError) as exc:
        # The SDK reports bad credentials as an ordinary BadRequestError whose
        # description is "Authentication failed", so the auth check has to run
        # before we treat it as a malformed payload.
        if _is_auth_error(exc):
            logger.error("Razorpay rejected the configured keys: %s", exc)
            return Response(
                {"error": "Payment gateway credentials are invalid. Check RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        if isinstance(exc, BadRequestError):
            logger.exception("Razorpay rejected the order payload")
            return Response({"error": "Could not create the payment order."}, status=status.HTTP_400_BAD_REQUEST)
        logger.exception("Razorpay order creation failed")
        return Response({"error": "Payment gateway is unavailable."}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    except Exception:
        logger.exception("Unexpected error while creating a Razorpay order")
        return Response({"error": "Payment gateway is unavailable."}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    return Response({
        "order_id": order["id"],
        "amount": order["amount"],
        "currency": order["currency"],
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def verify_payment(request):
    """STEP 3: verify the payment signature, then activate the plan.

    Body: { razorpay_order_id, razorpay_payment_id, razorpay_signature }
    Returns 400 and marks nothing as paid when the signature does not match.
    """
    order_id = request.data.get('razorpay_order_id') or request.data.get('order_id')
    payment_id = request.data.get('razorpay_payment_id') or request.data.get('payment_id')
    signature = request.data.get('razorpay_signature') or request.data.get('signature')

    if not (order_id and payment_id and signature):
        return Response(
            {"error": "razorpay_order_id, razorpay_payment_id and razorpay_signature are required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if not settings.RAZORPAY_KEY_SECRET:
        logger.error("RAZORPAY_KEY_SECRET is not set: cannot verify payments.")
        return Response({"error": "Payment gateway is not configured."},
                        status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    # 1) HMAC-SHA256(order_id + "|" + payment_id, KEY_SECRET)
    expected = hmac.new(
        settings.RAZORPAY_KEY_SECRET.encode('utf-8'),
        f"{order_id}|{payment_id}".encode('utf-8'),
        hashlib.sha256,
    ).hexdigest()

    if not hmac.compare_digest(expected, signature):
        logger.warning("Razorpay signature mismatch for order %s", order_id)
        # Signature mismatch → do NOT mark as paid.
        return Response({"error": "Payment signature verification failed."},
                        status=status.HTTP_400_BAD_REQUEST)

    # 2) Fetch our own order so the plan comes from Razorpay, not the client.
    client = _razorpay_client()
    if client is None:
        return Response({"error": "Payment gateway is not configured."},
                        status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    try:
        order = client.order.fetch(order_id)
    except (BadRequestError, GatewayError, ServerError) as exc:
        if _is_auth_error(exc):
            logger.error("Razorpay rejected the configured keys while fetching %s: %s", order_id, exc)
            return Response({"error": "Payment gateway credentials are invalid. Check RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET."},
                            status=status.HTTP_401_UNAUTHORIZED)
        if isinstance(exc, BadRequestError):
            return Response({"error": "Unknown payment order."}, status=status.HTTP_400_BAD_REQUEST)
        logger.exception("Failed to fetch order %s from Razorpay", order_id)
        return Response({"error": "Payment gateway is unavailable."},
                        status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    if order.get('status') != 'paid':
        return Response({"error": "This payment has not completed."},
                        status=status.HTTP_400_BAD_REQUEST)

    # receipt format: "<user_id>:<pg_id>:<plan>"
    try:
        owner_id, pg_id, plan = (order.get('receipt') or '').split(':', 2)
        owner_id, pg_id = int(owner_id), int(pg_id)
    except (TypeError, ValueError):
        logger.error("Order %s has a malformed receipt: %r", order_id, order.get('receipt'))
        return Response({"error": "Payment order could not be attributed to a plan."},
                        status=status.HTTP_400_BAD_REQUEST)

    user = request.user
    if owner_id != user.id:
        return Response({"error": "This payment order belongs to another account."},
                        status=status.HTTP_403_FORBIDDEN)

    pg, error = _billable_pg(user, pg_id)
    if error:
        return error

    if plan not in PLAN_PRICES_PAISE:
        return Response({"error": "Plan on this payment order is invalid."},
                        status=status.HTTP_400_BAD_REQUEST)

    charged = int(order.get('amount') or 0)

    # Re-verifying an order we already applied (e.g. the browser retried after a
    # dropped response) must succeed instead of tripping the amount check below.
    if SubscriptionHistory.objects.filter(pg=pg, notes__icontains=f"Order {order_id}.").exists():
        subscription = Subscription.objects.filter(pg=pg).first()
        return Response({
            "status": "verified",
            "already_processed": True,
            "payment_id": payment_id,
            "order_id": order_id,
            "subscription": SubscriptionSerializer(subscription).data if subscription else None,
        })

    # 3) The order must carry exactly what we would have charged for that change.
    expected_amount = _amount_due_paise(pg, plan)
    if charged != expected_amount:
        logger.error("Order %s amount %s != expected %s for pg=%s plan=%s",
                     order_id, charged, expected_amount, pg_id, plan)
        return Response({"error": "Order amount does not match the selected plan."},
                        status=status.HTTP_400_BAD_REQUEST)

    # 4) Apply the plan change. Re-verifying the same order is idempotent.
    subscription = _apply_verified_plan(pg, plan, charged, order_id)

    return Response({
        "status": "verified",
        "payment_id": payment_id,
        "order_id": order_id,
        "subscription": SubscriptionSerializer(subscription).data,
    })
