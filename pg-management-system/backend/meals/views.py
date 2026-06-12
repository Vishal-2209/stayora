from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from .models import Meal
from .serializers import MealSerializer
from core.permissions import IsOwnerOrManager
from django_filters.rest_framework import DjangoFilterBackend

class MealViewSet(viewsets.ModelViewSet):
    queryset = Meal.objects.all().order_by('time_slot')
    serializer_class = MealSerializer
    permission_classes = [IsAuthenticated, IsOwnerOrManager]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['pg', 'time_slot']

    def get_queryset(self):
        queryset = Meal.objects.all().order_by('time_slot')
        if self.request.user.role == 'OWNER':
            return queryset
        return queryset.filter(pg_id=self.request.user.pg_id)
