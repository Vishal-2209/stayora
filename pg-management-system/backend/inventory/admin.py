from django.contrib import admin
from unfold.admin import ModelAdmin
from .models import InventoryItem, ConsumptionRule, GroceryItem

@admin.register(InventoryItem)
class InventoryItemAdmin(ModelAdmin):
    list_display = ('name', 'current_stock', 'unit')
    search_fields = ('name',)

@admin.register(ConsumptionRule)
class ConsumptionRuleAdmin(ModelAdmin):
    list_display = ('inventory_item', 'meal', 'quantity_per_person')
    list_filter = ('meal',)
    search_fields = ('inventory_item__name',)

@admin.register(GroceryItem)
class GroceryItemAdmin(ModelAdmin):
    list_display = ('name', 'quantity', 'unit', 'minimum_stock', 'pg')
    list_filter = ('pg', 'unit')
    search_fields = ('name',)

