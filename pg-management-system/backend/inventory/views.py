from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from .models import InventoryItem, ConsumptionRule
from .serializers import InventoryItemSerializer, ConsumptionRuleSerializer
from core.permissions import IsStaffOrChef

class InventoryItemViewSet(viewsets.ModelViewSet):
    queryset = InventoryItem.objects.all().order_by('name')
    serializer_class = InventoryItemSerializer
    permission_classes = [IsAuthenticated, IsStaffOrChef]

    def get_queryset(self):
        queryset = InventoryItem.objects.all().order_by('name')
        if self.request.user.role == 'OWNER':
            return queryset
        return queryset.filter(pg_id=self.request.user.pg_id)

class ConsumptionRuleViewSet(viewsets.ModelViewSet):
    serializer_class = ConsumptionRuleSerializer
    permission_classes = [IsAuthenticated, IsStaffOrChef]
    filterset_fields = ['meal', 'inventory_item']

    def get_queryset(self):
        queryset = ConsumptionRule.objects.all().select_related('meal', 'inventory_item')
        if self.request.user.role == 'OWNER':
            return queryset
        return queryset.filter(inventory_item__pg_id=self.request.user.pg_id)

from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from django.utils import timezone
import math

@api_view(['GET'])
@permission_classes([IsAuthenticated, IsStaffOrChef])
def food_requirements(request):
    pg_id = request.query_params.get('pg_id')
    if request.user.role != 'OWNER':
        pg_id = request.user.pg_id
    meal_id = request.query_params.get('meal_id')
    
    if not meal_id:
        return Response({'error': 'meal_id is required'}, status=400)
        
    try:
        from meals.models import Meal
        meal = Meal.objects.get(id=meal_id)
    except Exception:
        return Response({'error': 'Invalid meal_id'}, status=400)
        
    today = timezone.now().date()
    from analytics_app.models import MealAnalyticsLog
    qs = MealAnalyticsLog.objects.filter(meal_type='BREAKFAST', timestamp__date=today)
    if pg_id:
        qs = qs.filter(resident__room__pg_id=pg_id)
        
    breakfast_count = qs.count()
    
    # Predict headcount
    headcount = breakfast_count
    if meal.time_slot == 'LUNCH':
        headcount = math.ceil(breakfast_count * 0.9)
    elif meal.time_slot == 'DINNER':
        headcount = math.ceil(breakfast_count * 0.8)
        
    # Calculate requirements
    rules = ConsumptionRule.objects.filter(meal=meal).select_related('inventory_item')
    
    requirements = []
    for rule in rules:
        item = rule.inventory_item
        total_required = round(rule.quantity_per_person * headcount, 3)
        stock_after = round(item.current_stock - total_required, 3)
        to_buy = 0
        if stock_after < item.minimum_stock:
            to_buy = round(item.minimum_stock - stock_after, 3)
            
        requirements.append({
            'item_id': item.id,
            'item_name': item.name,
            'unit': item.unit,
            'quantity_per_person': rule.quantity_per_person,
            'total_required': total_required,
            'current_stock': item.current_stock,
            'stock_after_meal': stock_after,
            'to_buy': max(0, to_buy)
        })
        
    return Response({
        'meal_name': meal.name,
        'predicted_headcount': headcount,
        'requirements': requirements
    })
