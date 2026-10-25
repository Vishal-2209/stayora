from rest_framework import serializers
from .models import Meal, Menu, MenuItem, MealAttendance
from core.plan import ensure_pg_in_scope

class MealSerializer(serializers.ModelSerializer):
    pg_name = serializers.CharField(source='pg.name', read_only=True)

    class Meta:
        model = Meal
        fields = '__all__'

    def validate_pg(self, value):
        # The payload chose the property unchecked: a meal row could be filed
        # under a tenant the caller doesn't run (and this viewset has no
        # perform_create to pin it).
        request = self.context.get('request')
        if request:
            ensure_pg_in_scope(request.user, value, field='pg')
        return value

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

        # An owner-supplied property id was used unchecked — a menu could be
        # filed under (and overwrite the duplicate-slot check of) a foreign
        # tenant's property. perform_create pins non-owners, so this bites
        # only the owner path.
        if pg is not None and request and request.user:
            ensure_pg_in_scope(request.user, pg, field='pg')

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
        """The resident must sit inside a property this user runs.

        The old check only looked at non-owners — an owner could log for any
        tenant's resident — and its ``value.room and ...`` guard let a
        roomless resident (which belongs to no property at all) through for
        everyone.
        """
        request = self.context.get('request')
        user = request.user if request else None
        if value.room is None:
            raise serializers.ValidationError(
                "This resident has no room, so their property cannot be verified."
            )
        if user is not None:
            ensure_pg_in_scope(user, value.room.pg, field='resident')
        return value


