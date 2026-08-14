from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.utils import timezone
from datetime import timedelta
from decimal import Decimal

from pgs.models import PG
from core.permissions import IsOwnerOrManager
from .models import Subscription, SubscriptionHistory
from .serializers import SubscriptionSerializer, SubscriptionHistorySerializer

class SubscriptionViewSet(viewsets.ModelViewSet):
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

        if Subscription.objects.filter(pg=pg).exists():
            return Response({"error": "Subscription already exists for this PG. Use upgrade/downgrade instead."}, status=400)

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
        plan = request.data.get('plan')
        user = request.user

        pg_id = request.user.pg_id if user.role != 'OWNER' else request.data.get('pg_id')

        if not pg_id or not plan:
            return Response({"error": "pg_id and plan are required."}, status=400)

        try:
            subscription = Subscription.objects.get(pg_id=pg_id)
        except Subscription.DoesNotExist:
            return Response({"error": "No subscription found for this PG."}, status=404)

        plan_rank = {'BASIC': 1, 'STANDARD': 2, 'PREMIUM': 3}
        current_rank = plan_rank.get(subscription.plan, 0)
        new_rank = plan_rank.get(plan, 0)

        if new_rank <= current_rank:
            return Response({"error": "New plan must be a higher tier for upgrade. Use downgrade if switching to a lower tier."}, status=400)

        prices = {'BASIC': 0.00, 'STANDARD': 3999.00, 'PREMIUM': 7999.00}
        amount = Decimal(str(prices.get(plan, 0.00) - prices.get(subscription.plan, 0.00)))

        old_plan = subscription.plan
        subscription.plan = plan
        subscription.status = Subscription.StatusType.ACTIVE
        subscription.save()

        SubscriptionHistory.objects.create(
            pg=subscription.pg,
            plan=plan,
            action=SubscriptionHistory.ActionType.UPGRADE,
            amount=amount,
            notes=f"Upgraded from {old_plan} to {plan}."
        )

        serializer = self.get_serializer(subscription)
        return Response(serializer.data)

    @action(detail=False, methods=['post'], url_path='downgrade')
    def downgrade(self, request):
        plan = request.data.get('plan')
        user = request.user

        pg_id = request.user.pg_id if user.role != 'OWNER' else request.data.get('pg_id')

        if not pg_id or not plan:
            return Response({"error": "pg_id and plan are required."}, status=400)

        try:
            subscription = Subscription.objects.get(pg_id=pg_id)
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
        user = request.user
        pg_id = request.user.pg_id if user.role != 'OWNER' else request.data.get('pg_id')

        if not pg_id:
            return Response({"error": "pg_id is required."}, status=400)

        try:
            subscription = Subscription.objects.get(pg_id=pg_id)
        except Subscription.DoesNotExist:
            return Response({"error": "No subscription found for this PG. Please purchase first."}, status=404)

        prices = {'BASIC': 0.00, 'STANDARD': 3999.00, 'PREMIUM': 7999.00}
        amount = Decimal(str(prices.get(subscription.plan, 0.00)))

        base_date = max(subscription.end_date or timezone.now(), timezone.now())
        subscription.end_date = base_date + timedelta(days=30)
        subscription.status = Subscription.StatusType.ACTIVE
        subscription.save()

        SubscriptionHistory.objects.create(
            pg=subscription.pg,
            plan=subscription.plan,
            action=SubscriptionHistory.ActionType.RENEW,
            amount=amount,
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
            subscription = Subscription.objects.get(pg_id=pg_id)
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
