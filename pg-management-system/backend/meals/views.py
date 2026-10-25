from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.utils import timezone
from datetime import datetime
from rest_framework.permissions import IsAuthenticated
from .models import Meal, Menu, MealAttendance
from .serializers import MealSerializer, MenuSerializer, MealAttendanceSerializer
from core.permissions import IsOwnerOrManager, IsStaffOrChef, RequiresStandardPlan, RequiresPremiumPlan, PlanScopedQuerysetMixin
from django_filters.rest_framework import DjangoFilterBackend

class MealViewSet(viewsets.ModelViewSet):
    queryset = Meal.objects.all().order_by('time_slot')
    serializer_class = MealSerializer
    permission_classes = [IsAuthenticated, IsOwnerOrManager]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['pg', 'time_slot']

    def get_queryset(self):
        queryset = Meal.objects.select_related('pg').all().order_by('time_slot')
        if self.request.user.role == 'OWNER':
            return queryset.filter(pg__owner=self.request.user)
        return queryset.filter(pg_id=self.request.user.pg_id)


class MenuViewSet(PlanScopedQuerysetMixin, viewsets.ModelViewSet):
    # The weekly menu grid is a Standard-plan feature.
    min_plan = 'STANDARD'
    queryset = Menu.objects.all().order_by('day_of_week', 'meal_type')
    serializer_class = MenuSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['pg', 'meal_type', 'day_of_week']

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsAuthenticated(), IsOwnerOrManager(), RequiresStandardPlan()]
        return [IsAuthenticated(), IsStaffOrChef(), RequiresStandardPlan()]

    def base_queryset(self):
        queryset = Menu.objects.prefetch_related('items').order_by('day_of_week', 'meal_type')
        if self.request.user.role == 'OWNER':
            return queryset.filter(pg__owner=self.request.user)
        return queryset.filter(pg_id=self.request.user.pg_id)

    def perform_create(self, serializer):
        if self.request.user.role != 'OWNER' or not serializer.validated_data.get('pg'):
            serializer.save(pg=self.request.user.pg)
        else:
            serializer.save()


class MealAttendanceViewSet(viewsets.ModelViewSet):
    queryset = MealAttendance.objects.all().order_by('-timestamp')
    serializer_class = MealAttendanceSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['meal_type', 'date', 'resident']

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsAuthenticated(), IsOwnerOrManager()]
        if self.action == 'report':
            # The multi-day report is a Premium extra (the middleware says
            # the same — but only for staff, and owners bypass it entirely).
            # The view now owns the rule for everyone.
            return [IsAuthenticated(), IsStaffOrChef(), RequiresPremiumPlan()]
        return [IsAuthenticated(), IsStaffOrChef()]

    def get_queryset(self):
        user = self.request.user
        queryset = MealAttendance.objects.select_related('resident', 'resident__room', 'resident__room__pg').all().order_by('-timestamp')
        if user.role == 'OWNER':
            return queryset.filter(resident__room__pg__owner=user)
        return queryset.filter(resident__room__pg_id=user.pg_id)

    @action(detail=False, methods=['get'], url_path='daily')
    def daily(self, request):
        date_str = request.query_params.get('date')
        if date_str:
            try:
                date = datetime.strptime(date_str, '%Y-%m-%d').date()
            except ValueError:
                return Response({"error": "Invalid date format. Use YYYY-MM-DD."}, status=status.HTTP_400_BAD_REQUEST)
        else:
            date = timezone.localdate()

        # Scope first (also applies select_related), then narrow by date.
        queryset = self.get_queryset().filter(date=date)

        breakfast_count = queryset.filter(meal_type='BREAKFAST').count()
        lunch_count = queryset.filter(meal_type='LUNCH').count()
        dinner_count = queryset.filter(meal_type='DINNER').count()

        serializer = self.get_serializer(queryset, many=True)

        return Response({
            "date": date,
            "counts": {
                "breakfast": breakfast_count,
                "lunch": lunch_count,
                "dinner": dinner_count,
                "total": queryset.count()
            },
            "records": serializer.data
        })

    @action(detail=False, methods=['get'], url_path='report')
    def report(self, request):
        start_date_str = request.query_params.get('start_date')
        end_date_str = request.query_params.get('end_date')
        resident_id = request.query_params.get('resident_id')
        pg_id = request.query_params.get('pg_id')

        user = request.user
        if user.role != 'OWNER':
            pg_id = user.pg_id

        today = timezone.localdate()
        if start_date_str:
            try:
                start_date = datetime.strptime(start_date_str, '%Y-%m-%d').date()
            except ValueError:
                return Response({"error": "Invalid start_date format. Use YYYY-MM-DD."}, status=status.HTTP_400_BAD_REQUEST)
        else:
            start_date = today - timezone.timedelta(days=7)

        if end_date_str:
            try:
                end_date = datetime.strptime(end_date_str, '%Y-%m-%d').date()
            except ValueError:
                return Response({"error": "Invalid end_date format. Use YYYY-MM-DD."}, status=status.HTTP_400_BAD_REQUEST)
        else:
            end_date = today

        filters = {
            'date__range': (start_date, end_date)
        }
        if resident_id:
            filters['resident_id'] = resident_id

        # Base on get_queryset() so OWNER is scoped to their own PGs and the
        # resident->room->pg join is already selected (no N+1 per row).
        queryset = self.get_queryset().filter(**filters).order_by('-date', '-timestamp')

        # pg_id only narrows further, and only within the caller's scope -
        # it can no longer reach another owner's PG.
        if pg_id:
            queryset = queryset.filter(resident__room__pg_id=pg_id)

        breakfast_count = queryset.filter(meal_type='BREAKFAST').count()
        lunch_count = queryset.filter(meal_type='LUNCH').count()
        dinner_count = queryset.filter(meal_type='DINNER').count()

        serializer = self.get_serializer(queryset, many=True)

        return Response({
            "start_date": start_date,
            "end_date": end_date,
            "breakfast_count": breakfast_count,
            "lunch_count": lunch_count,
            "dinner_count": dinner_count,
            "history": serializer.data
        })



