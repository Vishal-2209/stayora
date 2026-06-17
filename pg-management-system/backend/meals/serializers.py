from rest_framework import serializers
from .models import Meal, Menu, MenuItem, MealAttendance

class MealSerializer(serializers.ModelSerializer):
    pg_name = serializers.CharField(source='pg.name', read_only=True)

    class Meta:
        model = Meal
        fields = '__all__'

class MenuItemSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(required=False)

    class Meta:
        model = MenuItem
        fields = ['id', 'item_name']

class MenuSerializer(serializers.ModelSerializer):
    items = MenuItemSerializer(many=True, required=False, default=[])
    pg_name = serializers.CharField(source='pg.name', read_only=True)

    class Meta:
        model = Menu
        fields = ['id', 'pg', 'pg_name', 'meal_type', 'day_of_week', 'items']

    def validate(self, attrs):
        request = self.context.get('request')
        pg = attrs.get('pg')
        if not pg and request and request.user and request.user.role != 'OWNER':
            pg = request.user.pg
        elif not pg and self.instance:
            pg = self.instance.pg

        day_of_week = attrs.get('day_of_week', self.instance.day_of_week if self.instance else None)
        meal_type = attrs.get('meal_type', self.instance.meal_type if self.instance else None)

        queryset = Menu.objects.filter(pg=pg, day_of_week=day_of_week, meal_type=meal_type)
        if self.instance:
            queryset = queryset.exclude(pk=self.instance.pk)

        if queryset.exists():
            raise serializers.ValidationError(
                "A menu for this day of week and meal type already exists."
            )

        return attrs


    def create(self, validated_data):
        items_data = validated_data.pop('items', [])
        menu = Menu.objects.create(**validated_data)
        for item_data in items_data:
            MenuItem.objects.create(menu=menu, **item_data)
        return menu

    def update(self, instance, validated_data):
        items_data = validated_data.pop('items', None)
        instance.meal_type = validated_data.get('meal_type', instance.meal_type)
        instance.day_of_week = validated_data.get('day_of_week', instance.day_of_week)
        instance.pg = validated_data.get('pg', instance.pg)
        instance.save()

        if items_data is not None:
            keep_items = []
            for item_data in items_data:
                item_id = item_data.get('id')
                if item_id:
                    try:
                        item = MenuItem.objects.get(id=item_id, menu=instance)
                        item.item_name = item_data.get('item_name', item.item_name)
                        item.save()
                        keep_items.append(item.id)
                    except MenuItem.DoesNotExist:
                        item = MenuItem.objects.create(menu=instance, item_name=item_data.get('item_name'))
                        keep_items.append(item.id)
                else:
                    item = MenuItem.objects.create(menu=instance, **item_data)
                    keep_items.append(item.id)
            instance.items.exclude(id__in=keep_items).delete()
        
        return instance


class MealAttendanceSerializer(serializers.ModelSerializer):
    resident_name = serializers.CharField(source='resident.name', read_only=True)
    pg_name = serializers.CharField(source='resident.room.pg.name', read_only=True)

    class Meta:
        model = MealAttendance
        fields = ['id', 'resident', 'resident_name', 'pg_name', 'meal_type', 'date', 'timestamp']

    def validate(self, attrs):
        resident = attrs.get('resident')
        meal_type = attrs.get('meal_type')
        date = attrs.get('date')

        if MealAttendance.objects.filter(resident=resident, meal_type=meal_type, date=date).exists():
            raise serializers.ValidationError("Attendance has already been logged for this resident, meal type, and date.")
        return attrs

    def validate_resident(self, value):
        user = self.context['request'].user
        if user.role != 'OWNER' and value.room and value.room.pg_id != user.pg_id:
            raise serializers.ValidationError("You can only log attendance for residents in your PG.")
        return value


