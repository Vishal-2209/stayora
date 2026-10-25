from rest_framework import viewsets
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from .models import PG, Room
from .serializers import PGSerializer, RoomSerializer
from core.permissions import IsOwnerOrManager
from billing.models import Subscription, SubscriptionHistory

class PGViewSet(viewsets.ModelViewSet):
    queryset = PG.objects.all()
    serializer_class = PGSerializer
    permission_classes = [IsAuthenticated, IsOwnerOrManager]

    def get_queryset(self):
        if self.request.user.role == 'OWNER':
            return PG.objects.prefetch_related('rooms').filter(owner=self.request.user)
        return PG.objects.prefetch_related('rooms').filter(id=self.request.user.pg_id)

    def perform_create(self, serializer):
        # Only an owner may add a property, and the owner column is pinned to
        # whoever is making the request: the payload used to choose it, which
        # let a property be filed under (or handed to) any user id.
        if self.request.user.role != 'OWNER':
            raise PermissionDenied("Only owners can create properties.")
        pg = serializer.save(owner=self.request.user)
        # Every new property starts on the free Basic plan. It has no end date
        # because Basic is not a trial: it simply stays until the owner pays
        # for Standard or Premium.
        Subscription.objects.create(
            pg=pg,
            plan=Subscription.PlanType.BASIC,
            status=Subscription.StatusType.ACTIVE,
            end_date=None,
        )
        SubscriptionHistory.objects.create(
            pg=pg,
            plan=Subscription.PlanType.BASIC,
            action=SubscriptionHistory.ActionType.PURCHASE,
            amount=0,
            notes='Free Basic plan activated on property creation.',
        )

class RoomViewSet(viewsets.ModelViewSet):
    queryset = Room.objects.all()
    serializer_class = RoomSerializer
    permission_classes = [IsAuthenticated, IsOwnerOrManager]

    def get_queryset(self):
        if self.request.user.role == 'OWNER':
            queryset = Room.objects.select_related('pg').filter(pg__owner=self.request.user)
        else:
            queryset = Room.objects.select_related('pg').filter(pg_id=self.request.user.pg_id)
            
        pg_id = self.request.query_params.get('pg', None)
        if pg_id is not None:
            # For non-owners, they can only filter for their own PG anyway
            if self.request.user.role != 'OWNER' and str(pg_id) != str(self.request.user.pg_id):
                return queryset.none()
            queryset = queryset.filter(pg_id=pg_id)
        return queryset
