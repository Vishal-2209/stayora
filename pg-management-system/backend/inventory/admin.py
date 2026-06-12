from django.contrib import admin
from .models import InventoryItem, ConsumptionRule

@admin.register(InventoryItem)
class InventoryItemAdmin(admin.ModelAdmin):
    list_display = ('name', 'current_stock', 'unit')
    search_fields = ('name',)

@admin.register(ConsumptionRule)
class ConsumptionRuleAdmin(admin.ModelAdmin):
    list_display = ('inventory_item', 'meal', 'quantity_per_person')
    list_filter = ('meal',)
    search_fields = ('inventory_item__name',)
