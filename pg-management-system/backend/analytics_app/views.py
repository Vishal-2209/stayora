from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import NotFound
from rest_framework.response import Response
from django.utils import timezone
from functools import wraps
from .models import MealAnalyticsLog
from core.permissions import IsStaffOrChef, IsOwnerOrChef, IsOwner
from core.plan import scoped_pg_ids
from core.exceptions import PaymentRequired
import math


@api_view(['GET'])
@permission_classes([IsStaffOrChef])
def dashboard_summary(request):
    """The numbers the dashboard home runs on.

    Deliberately **not** behind a plan gate. Every other view in this module
    is paid, which left a Basic or Standard account opening the app to an
    empty page and one large padlock. Counts of one's own residents, rooms
    and attendance are the product working, not a premium extra, so they are
    free; the paid surface is the reports, exports and forecasts built on top.
    """
    from pgs.models import PG, Room
    from residents.models import Resident
    from attendance.models import Attendance
    from django.db.models import Count, Sum, Subquery, OuterRef

    user = request.user
    pgs = (
        PG.objects.filter(owner=user)
        if user.role == 'OWNER'
        else PG.objects.filter(id=user.pg_id)
    )
    pg_ids = list(pgs.values_list('id', flat=True))

    residents = Resident.objects.filter(status='ACTIVE', room__pg_id__in=pg_ids)
    rooms = Room.objects.filter(pg_id__in=pg_ids)

    beds = rooms.aggregate(v=Sum('capacity'))['v'] or 0
    occupied = residents.count()
    occupancy = round((occupied / beds) * 100, 1) if beds else 0.0

    # "In the building now" = the resident's most recent scan *today* was an
    # ENTRY. Subquery keeps it to two queries instead of one per resident.
    today = timezone.now().date()
    scans_today = Attendance.objects.filter(timestamp__date=today)
    last_scan_today = (
        scans_today
        .filter(resident_id=OuterRef('pk'))
        .order_by('-timestamp')
        .values('scan_type')[:1]
    )
    present_now = residents.annotate(
        scan_today=Subquery(last_scan_today)
    ).filter(scan_today='ENTRY').count()

    scoped_scans = scans_today.filter(resident__room__pg_id__in=pg_ids)
    entries_today = scoped_scans.filter(scan_type='ENTRY').count()
    exits_today = scoped_scans.filter(scan_type='EXIT').count()

    # Who hasn't been seen today. The home screen is opened to find out what
    # needs a human, so it needs the exception, not just the total: a hostel
    # owner's first question at 9am is who is missing, not how many exist.
    scanned_today = set(scans_today.values_list('resident_id', flat=True))
    absent_today = residents.exclude(pk__in=scanned_today).count()

    recent_qs = (
        Attendance.objects
        .filter(resident__room__pg_id__in=pg_ids)
        .select_related('resident', 'resident__room')
        .order_by('-timestamp')[:8]
    )
    recent = [
        {
            'id': a.id,
            'name': a.resident.name,
            'room': a.resident.room.room_number if a.resident.room else None,
            'type': a.scan_type,
            'time': timezone.localtime(a.timestamp).strftime('%H:%M'),
        }
        for a in recent_qs
    ]

    # Per-property rollup so the dashboard can list buildings with their own
    # bed count instead of one account-wide figure the owner can't act on.
    per_property = {
        r['room__pg_id']: r['n']
        for r in residents.values('room__pg_id').annotate(n=Count('id'))
    }
    beds_by_property = {
        r['pg_id']: r['v']
        for r in rooms.values('pg_id').annotate(v=Sum('capacity'))
    }
    property_stats = [
        {
            'id': p.id,
            'name': p.name,
            'residents': per_property.get(p.id, 0),
            'beds': beds_by_property.get(p.id, 0),
            'occupancy': (
                round((per_property.get(p.id, 0) / beds_by_property[p.id]) * 100, 1)
                if beds_by_property.get(p.id) else 0
            ),
        }
        for p in pgs
    ]

    return Response({
        'properties': len(pg_ids),
        'rooms': rooms.count(),
        'beds': beds,
        'residents': occupied,
        'beds_free': max(0, beds - occupied),
        'occupancy_rate': occupancy,
        'present_now': present_now,
        'entries_today': entries_today,
        'exits_today': exits_today,
        'absent_today': absent_today,
        'recent': recent,
        'property_stats': property_stats,
    })


def premium_plan_required(view_func):
    """Gate analytics behind Premium *and* pin them to readable properties.

    Sets ``request.analytics_pg_ids`` — the exact ids every view below must
    filter with, unconditionally. No view may fall back to an unscoped
    queryset: that is what let an owner who omitted ``?pg_id=`` export the
    whole platform (and a supplied foreign id read any Premium tenant, since
    the old check only ever looked at the subscription).

    * staff   → their own property, and only while it is on Premium;
    * owner with ``?pg_id=`` → 404 unless they own it, 402 unless it is
      Premium (404 first: never confirm another tenant's property exists);
    * owner without ``pg_id`` → every Premium property they own.
    """

    @wraps(view_func)
    def _wrapped(request, *args, **kwargs):
        user = request.user
        requested = request.query_params.get('pg_id')

        if user.role != 'OWNER':
            # Staff are pinned to their own property; a query param can
            # neither widen nor shift that.
            entitled = scoped_pg_ids(user, 'PREMIUM')
            if not entitled:
                raise PaymentRequired()
            request.analytics_pg_ids = entitled
            return view_func(request, *args, **kwargs)

        visible = scoped_pg_ids(user, 'BASIC')       # every property they own
        entitled = scoped_pg_ids(user, 'PREMIUM')    # ... on Premium

        if requested:
            try:
                requested = int(requested)
            except (TypeError, ValueError):
                raise NotFound()
            if requested not in visible:
                raise NotFound()
            if requested not in entitled:
                raise PaymentRequired()
            request.analytics_pg_ids = [requested]
        else:
            if not entitled:
                raise PaymentRequired()
            request.analytics_pg_ids = entitled

        return view_func(request, *args, **kwargs)

    return _wrapped

@api_view(['GET'])
@permission_classes([IsOwnerOrChef])
@premium_plan_required
def meal_prediction(request):
    pg_ids = request.analytics_pg_ids
    today = timezone.now().date()
    
    qs = MealAnalyticsLog.objects.filter(
        meal_type='BREAKFAST',
        timestamp__date=today,
        resident__room__pg_id__in=pg_ids,
    )
        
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
@permission_classes([IsOwner])
@premium_plan_required
def dashboard_stats(request):
    pg_ids = request.analytics_pg_ids
    today = timezone.now().date()
    
    from residents.models import Resident
    from pgs.models import PG, Room
    from inventory.models import InventoryItem
    from django.db.models import Count
    from django.db import models
    from datetime import timedelta
    
    # 1. High-Level Metrics
    residents = Resident.objects.filter(status='ACTIVE', room__pg_id__in=pg_ids)
    rooms = Room.objects.filter(pg_id__in=pg_ids)
        
    total_residents = residents.count()
    total_capacity = sum(room.capacity for room in rooms)
    occupancy_rate = round((total_residents / total_capacity * 100), 1) if total_capacity > 0 else 0
    
    # 2. Low Stock Alerts
    low_stock_items = InventoryItem.objects.filter(
        current_stock__lt=models.F('minimum_stock'), pg_id__in=pg_ids,
    )
    low_stock_count = low_stock_items.count()
    
    # 3. Weekly Attendance Trend
    # For simplicity, we just aggregate total meals taken in the last 7 days
    seven_days_ago = today - timedelta(days=7)
    meal_logs = MealAnalyticsLog.objects.filter(
        timestamp__date__gte=seven_days_ago, resident__room__pg_id__in=pg_ids,
    )
        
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
    today_logs = MealAnalyticsLog.objects.filter(
        timestamp__date=today, resident__room__pg_id__in=pg_ids,
    )
        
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

from attendance.models import Attendance, FaceScanLog
from billing.models import Subscription, SubscriptionHistory

@api_view(['GET'])
@permission_classes([IsOwner])
@premium_plan_required
def attendance_report(request):
    pg_ids = request.analytics_pg_ids
    today = timezone.now().date()
    from datetime import timedelta
    seven_days_ago = today - timedelta(days=7)
    
    qs = Attendance.objects.filter(
        timestamp__date__gte=seven_days_ago, resident__room__pg_id__in=pg_ids,
    )
        
    trend_dict = { (today - timedelta(days=6-i)).strftime('%Y-%m-%d'): {'ENTRY': 0, 'EXIT': 0} for i in range(7) }
    
    for att in qs:
        d = att.timestamp.date().strftime('%Y-%m-%d')
        if d in trend_dict:
            trend_dict[d][att.scan_type] += 1
            
    weekly_trend = [{'date': k, 'entry': v['ENTRY'], 'exit': v['EXIT']} for k, v in trend_dict.items()]
    return Response({'weekly_trend': weekly_trend})

@api_view(['GET'])
@permission_classes([IsOwner])
@premium_plan_required
def meal_report(request):
    pg_ids = request.analytics_pg_ids
    today = timezone.now().date()
    from datetime import timedelta
    seven_days_ago = today - timedelta(days=7)
    
    qs = MealAnalyticsLog.objects.filter(
        timestamp__date__gte=seven_days_ago, resident__room__pg_id__in=pg_ids,
    )
        
    trend_dict = { (today - timedelta(days=6-i)).strftime('%Y-%m-%d'): {'BREAKFAST': 0, 'LUNCH': 0, 'DINNER': 0} for i in range(7) }
    
    for log in qs:
        d = log.timestamp.date().strftime('%Y-%m-%d')
        if d in trend_dict and log.meal_type in trend_dict[d]:
            trend_dict[d][log.meal_type] += 1
            
    weekly_trend = [{'date': k, 'breakfast': v['BREAKFAST'], 'lunch': v['LUNCH'], 'dinner': v['DINNER']} for k, v in trend_dict.items()]
    return Response({'weekly_trend': weekly_trend})

@api_view(['GET'])
@permission_classes([IsOwner])
@premium_plan_required
def inventory_report(request):
    pg_ids = request.analytics_pg_ids
        
    from inventory.models import InventoryItem
    from django.db import models
    items = InventoryItem.objects.filter(pg_id__in=pg_ids)
        
    critical = items.filter(current_stock__lt=models.F('minimum_stock')).count()
    healthy = items.filter(current_stock__gte=models.F('minimum_stock')).count()
    
    return Response({
        'critical_items': critical,
        'healthy_items': healthy,
        'total_items': critical + healthy,
        'health_score': round((healthy / (critical + healthy) * 100), 1) if (critical + healthy) > 0 else 100
    })

@api_view(['GET'])
@permission_classes([IsOwner])
@premium_plan_required
def resident_report(request):
    pg_ids = request.analytics_pg_ids
        
    from residents.models import Resident
    residents = Resident.objects.filter(room__pg_id__in=pg_ids)
        
    active = residents.filter(status='ACTIVE').count()
    # The model's inactive choice is LEFT (there is no INACTIVE value — the
    # old filter matched nothing and always reported 0).
    inactive = residents.filter(status='LEFT').count()
    
    return Response({
        'active_residents': active,
        'inactive_residents': inactive,
        'total_residents': active + inactive
    })

@api_view(['GET'])
@permission_classes([IsOwner])
@premium_plan_required
def billing_report(request):
    pg_ids = request.analytics_pg_ids
        
    subs = Subscription.objects.filter(pg_id__in=pg_ids)
        
    active_subs = subs.filter(status='ACTIVE')
    mrr = 0
    plan_distribution = {'BASIC': 0, 'STANDARD': 0, 'PREMIUM': 0}
    
    for sub in active_subs:
        plan_distribution[sub.plan] += 1
        if sub.plan == 'STANDARD':
            mrr += 3999
        elif sub.plan == 'PREMIUM':
            mrr += 7999
            
    return Response({
        'mrr': mrr,
        'plan_distribution': [
            {'name': 'Basic', 'value': plan_distribution['BASIC']},
            {'name': 'Standard', 'value': plan_distribution['STANDARD']},
            {'name': 'Premium', 'value': plan_distribution['PREMIUM']}
        ],
        'active_subscriptions': active_subs.count(),
        'cancelled_subscriptions': subs.filter(status='CANCELLED').count()
    })

import csv
from django.http import HttpResponse
from io import BytesIO

@api_view(['GET'])
@permission_classes([IsOwner])
@premium_plan_required
def export_data(request):
    # Every queryset below is filtered by `analytics_pg_ids` (set by the
    # decorator) with no "if pg_id" escape hatch — omitting ?pg_id= used to
    # export the entire platform, and supplying a foreign id passed the old
    # subscription-only check.
    pg_ids = request.analytics_pg_ids
    report_type = request.query_params.get('type')
    file_format = request.query_params.get('file_format', 'csv')

    try:
        data = []
        headers = []
        filename = f"{report_type}_report"
        
        if report_type == 'attendance':
            from attendance.models import Attendance
            qs = Attendance.objects.filter(
                resident__room__pg_id__in=pg_ids,
            ).order_by('-timestamp')
            headers = ['Resident', 'Room', 'Type', 'Timestamp']
            data = [[a.resident.name, getattr(a.resident.room, 'room_number', 'N/A') if getattr(a.resident, 'room', None) else 'N/A', a.scan_type, a.timestamp.strftime('%Y-%m-%d %H:%M:%S')] for a in qs]
            
        elif report_type == 'meals':
            qs = MealAnalyticsLog.objects.filter(
                resident__room__pg_id__in=pg_ids,
            ).order_by('-timestamp')
            headers = ['Resident', 'Meal Type', 'Timestamp']
            data = [[m.resident.name, m.meal_type, m.timestamp.strftime('%Y-%m-%d %H:%M:%S')] for m in qs]
            
        elif report_type == 'inventory':
            from inventory.models import InventoryItem
            qs = InventoryItem.objects.filter(pg_id__in=pg_ids)
            headers = ['Item Name', 'Current Stock', 'Minimum Stock', 'Unit', 'Status']
            data = [[i.name, i.current_stock, i.minimum_stock, i.unit, 'Critical' if i.current_stock < i.minimum_stock else 'Healthy'] for i in qs]
            
        elif report_type == 'residents':
            from residents.models import Resident
            qs = Resident.objects.filter(room__pg_id__in=pg_ids)
            headers = ['Name', 'Phone', 'Room', 'Status', 'Join Date']
            # The model has no `created_at` — it crashed the whole export.
            data = [[r.name, r.phone, getattr(r.room, 'room_number', 'N/A') if getattr(r, 'room', None) else 'N/A', r.status, r.joining_date.strftime('%Y-%m-%d') if r.joining_date else ''] for r in qs]
            
        elif report_type == 'billing':
            from billing.models import Subscription
            qs = Subscription.objects.filter(pg_id__in=pg_ids)
            headers = ['Property', 'Plan', 'Start Date', 'End Date', 'Status']
            # A Subscription has no `resident` — it belongs to a property.
            data = [[s.pg.name, s.plan, s.start_date.strftime('%Y-%m-%d') if s.start_date else '', s.end_date.strftime('%Y-%m-%d') if s.end_date else '', s.status] for s in qs]
            
        else:
            return Response({'error': 'Invalid report type'}, status=400)
            
        if file_format == 'csv':
            response = HttpResponse(content_type='text/csv')
            response['Content-Disposition'] = f'attachment; filename="{filename}.csv"'
            writer = csv.writer(response)
            writer.writerow(headers)
            for row in data:
                writer.writerow(row)
            return response
            
        elif file_format == 'excel':
            import openpyxl
            wb = openpyxl.Workbook()
            ws = wb.active
            ws.title = "Report"
            ws.append(headers)
            for row in data:
                ws.append(row)
                
            response = HttpResponse(content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
            response['Content-Disposition'] = f'attachment; filename="{filename}.xlsx"'
            wb.save(response)
            return response
            
        elif file_format == 'pdf':
            from reportlab.lib import colors
            from reportlab.lib.pagesizes import letter, landscape
            from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph
            from reportlab.lib.styles import getSampleStyleSheet
            response = HttpResponse(content_type='application/pdf')
            response['Content-Disposition'] = f'attachment; filename="{filename}.pdf"'
            
            doc = SimpleDocTemplate(response, pagesize=landscape(letter))
            elements = []
            styles = getSampleStyleSheet()
            elements.append(Paragraph(f"{report_type.capitalize()} Report", styles['Title']))
            
            table_data = [headers] + data
            if not data:
                table_data.append(["No records found", "", "", "", ""][:len(headers)])
                
            t = Table(table_data)
            t.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.grey),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
                ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
                ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
                ('GRID', (0, 0), (-1, -1), 1, colors.black)
            ]))
            elements.append(t)
            doc.build(elements)
            return response
            
        return Response({'error': 'Invalid format'}, status=400)
    except Exception:
        # Traceback goes to the server log only — echoing str(e) to the
        # client can leak query fragments and model internals.
        import traceback
        traceback.print_exc()
        return Response({'error': 'Export failed'}, status=500)
