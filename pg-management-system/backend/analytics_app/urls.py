from django.urls import path
from .views import (
    meal_prediction, dashboard_stats, dashboard_summary, attendance_report,
    meal_report, inventory_report, resident_report, billing_report,
    export_data
)

urlpatterns = [
    path('summary/', dashboard_summary, name='dashboard-summary'),
    path('meal-prediction/', meal_prediction, name='meal-prediction'),
    path('dashboard/', dashboard_stats, name='dashboard-stats'),
    path('reports/attendance/', attendance_report, name='attendance-report'),
    path('reports/meals/', meal_report, name='meal-report'),
    path('reports/inventory/', inventory_report, name='inventory-report'),
    path('reports/residents/', resident_report, name='resident-report'),
    path('reports/billing/', billing_report, name='billing-report'),
    path('export/', export_data, name='export-data'),
]
