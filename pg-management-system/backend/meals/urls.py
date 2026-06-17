from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import MealViewSet, MenuViewSet, MealAttendanceViewSet

router = DefaultRouter()
router.register(r'meals', MealViewSet, basename='meal')
router.register(r'menus', MenuViewSet, basename='menu')
router.register(r'meal-attendance', MealAttendanceViewSet, basename='mealattendance')

urlpatterns = [
    path('', include(router.urls)),
]


