from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    InventoryItemViewSet, 
    ConsumptionRuleViewSet, 
    food_requirements, 
    GroceryItemViewSet,
    inventory_dashboard,
    get_purchase_suggestions,
    add_stock
)

router = DefaultRouter()
router.register(r'items', InventoryItemViewSet, basename='inventoryitem')
router.register(r'rules', ConsumptionRuleViewSet, basename='consumptionrule')
router.register(r'grocery', GroceryItemViewSet, basename='groceryitem')

urlpatterns = [
    path('requirements/', food_requirements, name='food-requirements'),
    path('dashboard/', inventory_dashboard, name='inventory-dashboard'),
    path('purchase-suggestions/', get_purchase_suggestions, name='purchase-suggestions'),
    path('add-stock/', add_stock, name='add-stock'),
    path('', include(router.urls)),
]


