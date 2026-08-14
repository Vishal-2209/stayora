from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from .models import InventoryItem, ConsumptionRule, GroceryItem, PurchaseSuggestion
from .serializers import InventoryItemSerializer, ConsumptionRuleSerializer, GroceryItemSerializer, PurchaseSuggestionSerializer
from core.permissions import IsOwnerOrChef
from django_filters.rest_framework import DjangoFilterBackend

class InventoryItemViewSet(viewsets.ModelViewSet):
    queryset = InventoryItem.objects.all().order_by('name')
    serializer_class = InventoryItemSerializer
    permission_classes = [IsAuthenticated, IsOwnerOrChef]

    def get_queryset(self):
        queryset = InventoryItem.objects.select_related('pg').all().order_by('name')
        if self.request.user.role == 'OWNER':
            return queryset.filter(pg__owner=self.request.user)
        return queryset.filter(pg_id=self.request.user.pg_id)

class ConsumptionRuleViewSet(viewsets.ModelViewSet):
    serializer_class = ConsumptionRuleSerializer
    permission_classes = [IsAuthenticated, IsOwnerOrChef]
    filterset_fields = ['meal', 'inventory_item']

    def get_queryset(self):
        queryset = ConsumptionRule.objects.all().select_related('meal', 'inventory_item')
        if self.request.user.role == 'OWNER':
            return queryset.filter(inventory_item__pg__owner=self.request.user)
        return queryset.filter(inventory_item__pg_id=self.request.user.pg_id)

from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from django.utils import timezone
import math
from django.views.decorators.cache import cache_page

@api_view(['GET'])
@permission_classes([IsAuthenticated, IsOwnerOrChef])
@cache_page(60 * 5)
def food_requirements(request):
    pg_id = request.query_params.get('pg_id')
    if request.user.role != 'OWNER':
        pg_id = request.user.pg_id
    elif pg_id:
        from pgs.models import PG
        if not PG.objects.filter(id=pg_id, owner=request.user).exists():
            return Response({"error": "PG not found or access denied"}, status=403)
    
    if not pg_id:
        from pgs.models import PG
        first_pg = PG.objects.filter(owner=request.user).first() if request.user.role == 'OWNER' else None
        pg_id = first_pg.id if first_pg else None

        if not pg_id:
            return Response({})

        try:
            pg = PG.objects.get(id=pg_id)
        except PG.DoesNotExist:
            return Response({"error": "PG not found"}, status=400)

        resident_count = Resident.objects.filter(room__pg=pg, status='ACTIVE').count()
        required_stock = InventoryCalculationService.calculate_requirements(pg, resident_count)

        response_data = {}
        for key, val in required_stock.items():
            item = InventoryItem.objects.filter(pg=pg, name__iexact=key).first()
            if not item:
                item = InventoryItem.objects.filter(pg=pg, name__icontains=key).first()
            unit = item.unit if item else 'kg'
            
            formatted_val = int(val) if val == int(val) else val
            response_data[key.lower()] = f"{formatted_val} {unit}"

        return Response(response_data)
        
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


class GroceryItemViewSet(viewsets.ModelViewSet):
    queryset = GroceryItem.objects.all().order_by('name')
    serializer_class = GroceryItemSerializer
    permission_classes = [IsAuthenticated, IsOwnerOrChef]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['pg', 'name']

    def get_queryset(self):
        queryset = GroceryItem.objects.all().order_by('name')
        if self.request.user.role == 'OWNER':
            return queryset.filter(pg__owner=self.request.user)
        return queryset.filter(pg_id=self.request.user.pg_id)

    def perform_create(self, serializer):
        if self.request.user.role != 'OWNER' or not serializer.validated_data.get('pg'):
            serializer.save(pg=self.request.user.pg)
        else:
            serializer.save()



@api_view(['GET'])
@permission_classes([IsAuthenticated, IsOwnerOrChef])
@cache_page(60 * 5)
def inventory_dashboard(request):
    pg_id = request.query_params.get('pg_id')
    if request.user.role != 'OWNER':
        pg_id = request.user.pg_id
    elif pg_id:
        from pgs.models import PG
        if not PG.objects.filter(id=pg_id, owner=request.user).exists():
            return Response({"error": "PG not found or access denied"}, status=403)

    if not pg_id:
        from pgs.models import PG
        first_pg = PG.objects.filter(owner=request.user).first() if request.user.role == 'OWNER' else None
        pg_id = first_pg.id if first_pg else None

    if not pg_id:
        return Response({
            "current_stock": [],
            "required_stock": {},
            "low_stock_alerts": []
        })

    from pgs.models import PG
    from residents.models import Resident
    from .services import InventoryCalculationService

    try:
        pg = PG.objects.get(id=pg_id)
    except PG.DoesNotExist:
        return Response({"error": "PG not found"}, status=400)

    resident_count = Resident.objects.filter(room__pg=pg, status='ACTIVE').count()
    required_stock = InventoryCalculationService.calculate_requirements(pg, resident_count)

    items = InventoryItem.objects.filter(pg=pg).order_by('name')
    current_stock = []
    low_stock_alerts = []

    for item in items:
        is_low = item.current_stock < item.minimum_stock
        item_data = {
            "id": item.id,
            "name": item.name,
            "current_stock": item.current_stock,
            "minimum_stock": item.minimum_stock,
            "unit": item.unit,
            "is_low": is_low
        }
        current_stock.append(item_data)
        if is_low:
            low_stock_alerts.append(item_data)

    return Response({
        "pg_name": pg.name,
        "resident_count": resident_count,
        "current_stock": current_stock,
        "required_stock": required_stock,
        "low_stock_alerts": low_stock_alerts
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsOwnerOrChef])
@cache_page(60 * 5)
def get_purchase_suggestions(request):
    pg_id = request.query_params.get('pg_id')
    if request.user.role != 'OWNER':
        pg_id = request.user.pg_id
    elif pg_id:
        from pgs.models import PG
        if not PG.objects.filter(id=pg_id, owner=request.user).exists():
            return Response({"error": "PG not found or access denied"}, status=403)

    if not pg_id:
        from pgs.models import PG
        first_pg = PG.objects.filter(owner=request.user).first() if request.user.role == 'OWNER' else None
        pg_id = first_pg.id if first_pg else None

    if not pg_id:
        return Response([])

    from pgs.models import PG
    from residents.models import Resident
    from .services import InventoryCalculationService

    try:
        pg = PG.objects.get(id=pg_id)
    except PG.DoesNotExist:
        return Response({"error": "PG not found"}, status=400)

    resident_count = Resident.objects.filter(room__pg=pg, status='ACTIVE').count()
    required_stock = InventoryCalculationService.calculate_requirements(pg, resident_count)

    items = InventoryItem.objects.filter(pg=pg)

    # Delete old suggestions for this PG to avoid duplicate build-up
    PurchaseSuggestion.objects.filter(item__pg=pg).delete()

    suggestions = []
    for item in items:
        required_qty = 0.0
        for key, val in required_stock.items():
            if (key.lower() in item.name.lower() or 
                item.name.lower() in key.lower() or
                (key.lower().endswith('s') and key.lower()[:-1] in item.name.lower()) or
                (item.name.lower().endswith('s') and item.name.lower()[:-1] in key.lower())):
                required_qty = val
                break
        
        shortage_qty = round(required_qty - item.current_stock, 3)
        if shortage_qty > 0:
            suggestion = PurchaseSuggestion.objects.create(
                item=item,
                required_quantity=required_qty,
                shortage_quantity=shortage_qty
            )
            suggestions.append(suggestion)

    serializer = PurchaseSuggestionSerializer(suggestions, many=True)
    return Response(serializer.data)

from django.db import transaction

@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrChef])
def add_stock(request):
    pg_id = request.data.get('pg_id')
    if request.user.role != 'OWNER':
        pg_id = request.user.pg_id
    else:
        from pgs.models import PG
        if pg_id and not PG.objects.filter(id=pg_id, owner=request.user).exists():
            return Response({"error": "PG not found or access denied"}, status=403)
        
    items = request.data.get('items', [])
    if not pg_id or not items:
        return Response({"error": "pg_id and items are required."}, status=400)
        
    try:
        with transaction.atomic():
            for item_data in items:
                item_id = item_data.get('id')
                quantity_added = float(item_data.get('quantity_added', 0))
                
                if quantity_added > 0:
                    inventory_item = InventoryItem.objects.get(id=item_id, pg_id=pg_id)
                    inventory_item.current_stock += quantity_added
                    inventory_item.save()
                    
        return Response({"message": "Stock updated successfully"})
    except InventoryItem.DoesNotExist:
        return Response({"error": f"Item {item_id} not found in this PG."}, status=404)
    except Exception as e:
        return Response({"error": str(e)}, status=400)
