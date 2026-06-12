from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from django.utils import timezone
from .models import MealAnalyticsLog
from core.permissions import IsStaffOrChef
import math

@api_view(['GET'])
@permission_classes([IsStaffOrChef])
def meal_prediction(request):
    pg_id = request.query_params.get('pg_id')
    if request.user.role != 'OWNER':
        pg_id = request.user.pg_id
    today = timezone.now().date()
    
    qs = MealAnalyticsLog.objects.filter(
        meal_type='BREAKFAST',
        timestamp__date=today
    )
    
    if pg_id:
        qs = qs.filter(resident__room__pg_id=pg_id)
        
    breakfast_count = qs.count()
    
    lunch_prediction = math.ceil(breakfast_count * 0.9)
    dinner_prediction = math.ceil(breakfast_count * 0.8)
    
    return Response({
        'date': today,
        'breakfast_attendance': breakfast_count,
        'predicted_lunch': lunch_prediction,
        'predicted_dinner': dinner_prediction
    })

@api_view(['GET'])
@permission_classes([IsStaffOrChef])
def dashboard_stats(request):
    pg_id = request.query_params.get('pg_id')
    if request.user.role != 'OWNER':
        pg_id = request.user.pg_id
    today = timezone.now().date()
    
    from residents.models import Resident
    from pgs.models import PG, Room
    from inventory.models import InventoryItem
    from django.db.models import Count
    from django.db import models
    from datetime import timedelta
    
    # 1. High-Level Metrics
    residents = Resident.objects.filter(status='ACTIVE')
    rooms = Room.objects.all()
    if pg_id:
        residents = residents.filter(room__pg_id=pg_id)
        rooms = rooms.filter(pg_id=pg_id)
        
    total_residents = residents.count()
    total_capacity = sum(room.capacity for room in rooms)
    occupancy_rate = round((total_residents / total_capacity * 100), 1) if total_capacity > 0 else 0
    
    # 2. Low Stock Alerts
    low_stock_items = InventoryItem.objects.filter(current_stock__lt=models.F('minimum_stock'))
    if pg_id:
        low_stock_items = low_stock_items.filter(pg_id=pg_id)
    low_stock_count = low_stock_items.count()
    
    # 3. Weekly Attendance Trend
    # For simplicity, we just aggregate total meals taken in the last 7 days
    seven_days_ago = today - timedelta(days=7)
    meal_logs = MealAnalyticsLog.objects.filter(timestamp__date__gte=seven_days_ago)
    if pg_id:
        meal_logs = meal_logs.filter(resident__room__pg_id=pg_id)
        
    # Aggregate by day
    # We use a simple python dict to aggregate because sqlite date truncation can be tricky
    trend_dict = {}
    for i in range(7):
        d = (today - timedelta(days=6-i)).strftime('%Y-%m-%d')
        trend_dict[d] = 0
        
    for log in meal_logs:
        d = log.timestamp.date().strftime('%Y-%m-%d')
        if d in trend_dict:
            trend_dict[d] += 1
            
    weekly_trend = [{'date': k, 'attendances': v} for k, v in trend_dict.items()]
    
    # 4. Meal Distribution (Today)
    today_logs = MealAnalyticsLog.objects.filter(timestamp__date=today)
    if pg_id:
        today_logs = today_logs.filter(resident__room__pg_id=pg_id)
        
    meal_distribution = [
        {'name': 'Breakfast', 'value': today_logs.filter(meal_type='BREAKFAST').count()},
        {'name': 'Lunch', 'value': today_logs.filter(meal_type='LUNCH').count()},
        {'name': 'Dinner', 'value': today_logs.filter(meal_type='DINNER').count()},
    ]
    
    return Response({
        'total_residents': total_residents,
        'occupancy_rate': occupancy_rate,
        'low_stock_count': low_stock_count,
        'weekly_trend': weekly_trend,
        'meal_distribution': meal_distribution
    })
