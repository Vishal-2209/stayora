from rest_framework import serializers
from .models import Subscription, SubscriptionHistory

class SubscriptionSerializer(serializers.ModelSerializer):
    pg_name = serializers.CharField(source='pg.name', read_only=True)
    is_active = serializers.BooleanField(read_only=True)

    class Meta:
        model = Subscription
        fields = ['id', 'pg', 'pg_name', 'plan', 'status', 'start_date', 'end_date', 'is_active', 'created_at', 'updated_at']
        # Defence in depth: even if a viewset ever writes through this
        # serializer again, the fields that decide what was paid for can
        # only be set by the billing actions (or a verified payment).
        read_only_fields = ('pg', 'plan', 'status', 'start_date', 'end_date')

class SubscriptionHistorySerializer(serializers.ModelSerializer):
    pg_name = serializers.CharField(source='pg.name', read_only=True)

    class Meta:
        model = SubscriptionHistory
        fields = '__all__'
