from rest_framework import serializers
from .models import PG, Room
from core.plan import ensure_pg_in_scope

class RoomSerializer(serializers.ModelSerializer):
    class Meta:
        model = Room
        fields = '__all__'

    def validate_pg(self, value):
        # Rooms have no perform_create pinning: without this check a create
        # could plant rooms in someone else's property, and an update could
        # move a room there (the scoped queryset only ever filtered reads).
        request = self.context.get('request')
        if request:
            ensure_pg_in_scope(request.user, value, field='pg')
        return value

class PGSerializer(serializers.ModelSerializer):
    rooms = RoomSerializer(many=True, read_only=True)

    class Meta:
        model = PG
        fields = '__all__'
        # Ownership is set by PGViewSet.perform_create from the authenticated
        # user — writable here it meant any signed-in account could re-file a
        # property under another account (or strip it from its owner).
        read_only_fields = ('owner',)
