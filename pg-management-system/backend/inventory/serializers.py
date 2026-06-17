from rest_framework import serializers
from .models import InventoryItem, ConsumptionRule, PurchaseSuggestion, GroceryItem

class InventoryItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = InventoryItem
        fields = '__all__'

class ConsumptionRuleSerializer(serializers.ModelSerializer):
    meal_name = serializers.CharField(source='meal.name', read_only=True)
    item_name = serializers.CharField(source='inventory_item.name', read_only=True)
    unit = serializers.CharField(source='inventory_item.unit', read_only=True)

    class Meta:
        model = ConsumptionRule
        fields = '__all__'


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


