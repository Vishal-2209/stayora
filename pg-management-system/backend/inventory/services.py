from django.db.models import Sum
from meals.models import Menu, Meal
from .models import ConsumptionRule, InventoryItem

class InventoryCalculationService:
    @staticmethod
    def calculate_requirements(pg, resident_count, menus=None):
        """
        Calculates the required grocery inventory based on:
        - Current menu (active slots)
        - Resident count
        - Consumption rules
        
        Returns:
            dict: Required quantities for Rice, Dal, Flour, Milk, Vegetables, and any other items.
        """
        requirements = {
            'Rice': 0.0,
            'Dal': 0.0,
            'Flour': 0.0,
            'Milk': 0.0,
            'Vegetables': 0.0
        }

        # If menus are not provided, default to all menus for this PG
        if menus is None:
            menus = Menu.objects.filter(pg=pg).prefetch_related('items')

        # We only count menus that have items defined
        active_menus = [m for m in menus if m.items.exists()]
        if not active_menus:
            return requirements

        # Count occurrences of each active meal type (BREAKFAST, LUNCH, DINNER)
        slot_counts = {}
        for m in active_menus:
            slot_counts[m.meal_type] = slot_counts.get(m.meal_type, 0) + 1

        # Retrieve meals matching the active slots for this PG
        meals = Meal.objects.filter(pg=pg, time_slot__in=slot_counts.keys())
        
        # Get all consumption rules for these meals
        rules = ConsumptionRule.objects.filter(meal__in=meals).select_related('inventory_item')

        for rule in rules:
            item_name = rule.inventory_item.name
            meal_type = rule.meal.time_slot
            occurrences = slot_counts.get(meal_type, 0)
            
            quantity_needed = rule.quantity_per_person * resident_count * occurrences

            # Map the item name to our output keys (handling case insensitivity and singular/plural)
            matched_key = None
            for key in requirements.keys():
                if (key.lower() in item_name.lower() or 
                    item_name.lower() in key.lower() or
                    (key.lower().endswith('s') and key.lower()[:-1] in item_name.lower()) or
                    (item_name.lower().endswith('s') and item_name.lower()[:-1] in key.lower())):
                    matched_key = key
                    break
            
            if matched_key:
                requirements[matched_key] = round(requirements[matched_key] + quantity_needed, 3)
            else:
                requirements[item_name] = round(requirements.get(item_name, 0.0) + quantity_needed, 3)

        return requirements
