from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import PGViewSet, RoomViewSet

router = DefaultRouter()
router.register(r'pgs', PGViewSet, basename='pg')
router.register(r'rooms', RoomViewSet, basename='room')

urlpatterns = [
    path('', include(router.urls)),
]
