from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import InventoryItemViewSet, ConsumptionRuleViewSet, food_requirements

router = DefaultRouter()
router.register(r'items', InventoryItemViewSet, basename='inventoryitem')
router.register(r'rules', ConsumptionRuleViewSet, basename='consumptionrule')

urlpatterns = [
    path('requirements/', food_requirements, name='food-requirements'),
    path('', include(router.urls)),
]
