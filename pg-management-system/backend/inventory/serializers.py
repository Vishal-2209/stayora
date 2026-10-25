from rest_framework import serializers
from .models import InventoryItem, ConsumptionRule, PurchaseSuggestion, GroceryItem
from core.plan import ensure_pg_in_scope

class InventoryItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = InventoryItem
        fields = '__all__'

    def validate_pg(self, value):
        # This viewset has no perform_create: the payload's property was
        # taken on trust, foreign rows included.
        request = self.context.get('request')
        if request:
            ensure_pg_in_scope(request.user, value, field='pg')
        return value

class ConsumptionRuleSerializer(serializers.ModelSerializer):
    meal_name = serializers.CharField(source='meal.name', read_only=True)
    item_name = serializers.CharField(source='inventory_item.name', read_only=True)
    unit = serializers.CharField(source='inventory_item.unit', read_only=True)

    class Meta:
        model = ConsumptionRule
        fields = '__all__'

    def validate_meal(self, value):
        request = self.context.get('request')
        if request:
            ensure_pg_in_scope(request.user, value.pg, field='meal')
        return value

    def validate_inventory_item(self, value):
        request = self.context.get('request')
        if request:
            ensure_pg_in_scope(request.user, value.pg, field='inventory_item')
        return value

    def validate(self, attrs):
        # Both sides in scope but on *different* properties would let one
        # property's meals deduct another's stock (the deduction follows the
        # rule, not the caller).
        meal = attrs.get('meal', self.instance.meal if self.instance else None)
        item = attrs.get('inventory_item', self.instance.inventory_item if self.instance else None)
        if meal and item and meal.pg_id != item.pg_id:
            raise serializers.ValidationError(
                "The meal and the stock item must belong to the same property."
            )
        return attrs


class GroceryItemSerializer(serializers.ModelSerializer):
    pg_name = serializers.CharField(source='pg.name', read_only=True)

    class Meta:
        model = GroceryItem
        fields = ['id', 'pg', 'pg_name', 'name', 'quantity', 'unit', 'minimum_stock']

    def validate(self, attrs):
        request = self.context.get('request')
        pg = attrs.get('pg')
        if not pg and request and request.user and request.user.role != 'OWNER':
            pg = request.user.pg
        elif not pg and self.instance:
            pg = self.instance.pg

        # Same gap as menus: an owner could file a grocery row under any
        # property (perform_create pins everyone else).
        if pg is not None and request and request.user:
            ensure_pg_in_scope(request.user, pg, field='pg')

        name = attrs.get('name', self.instance.name if self.instance else None)

        queryset = GroceryItem.objects.filter(pg=pg, name=name)
        if self.instance:
            queryset = queryset.exclude(pk=self.instance.pk)

        if queryset.exists():
            raise serializers.ValidationError("A grocery item with this name already exists for this PG.")

        return attrs


class PurchaseSuggestionSerializer(serializers.ModelSerializer):
    item_name = serializers.CharField(source='item.name', read_only=True)
    unit = serializers.CharField(source='item.unit', read_only=True)

    class Meta:
        model = PurchaseSuggestion
        fields = ['id', 'item', 'item_name', 'unit', 'required_quantity', 'shortage_quantity', 'date']


