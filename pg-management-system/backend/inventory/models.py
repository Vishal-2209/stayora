from django.db import models
from meals.models import Meal

class InventoryItem(models.Model):
    pg = models.ForeignKey('pgs.PG', on_delete=models.CASCADE, related_name='inventory_items', null=True, blank=True)
    name = models.CharField(max_length=255, db_index=True)
    unit = models.CharField(max_length=50, help_text="e.g., kg, liters, units")
    current_stock = models.FloatField(default=0.0)
    minimum_stock = models.FloatField(default=0.0)

    def __str__(self):
        return self.name

class ConsumptionRule(models.Model):
    meal = models.ForeignKey(Meal, on_delete=models.CASCADE, related_name='consumption_rules')
    inventory_item = models.ForeignKey(InventoryItem, on_delete=models.CASCADE, related_name='consumption_rules')
    quantity_per_person = models.FloatField(help_text="Quantity consumed per person in the specified unit")

    def __str__(self):
        return f"{self.inventory_item.name} for {self.meal.name}"

class PurchaseSuggestion(models.Model):
    item = models.ForeignKey(InventoryItem, on_delete=models.CASCADE, related_name='purchase_suggestions')
    required_quantity = models.FloatField()
    shortage_quantity = models.FloatField()
    date = models.DateField(auto_now_add=True)

    def __str__(self):
        return f"Suggest buy {self.shortage_quantity} {self.item.unit} of {self.item.name} on {self.date}"


class GroceryItem(models.Model):
    pg = models.ForeignKey('pgs.PG', on_delete=models.CASCADE, related_name='grocery_items', null=True, blank=True)
    name = models.CharField(max_length=255, db_index=True)
    quantity = models.FloatField(default=0.0)
    unit = models.CharField(max_length=50, help_text="e.g., kg, liters, units")
    minimum_stock = models.FloatField(default=0.0)

    class Meta:
        unique_together = ('pg', 'name')

    def __str__(self):
        return f"{self.name} ({self.quantity} {self.unit})"

