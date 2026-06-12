from django.urls import path
from .views import meal_prediction, dashboard_stats

urlpatterns = [
    path('meal-prediction/', meal_prediction, name='meal-prediction'),
    path('dashboard/', dashboard_stats, name='dashboard-stats'),
]
