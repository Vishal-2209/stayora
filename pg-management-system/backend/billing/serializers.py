from rest_framework import serializers
from .models import Subscription, SubscriptionHistory

class SubscriptionSerializer(serializers.ModelSerializer):
    pg_name = serializers.CharField(source='pg.name', read_only=True)
    is_active = serializers.BooleanField(read_only=True)

    class Meta:
        model = Subscription
        fields = ['id', 'pg', 'pg_name', 'plan', 'status', 'start_date', 'end_date', 'is_active', 'created_at', 'updated_at']

class SubscriptionHistorySerializer(serializers.ModelSerializer):
    pg_name = serializers.CharField(source='pg.name', read_only=True)

    class Meta:
        model = SubscriptionHistory
        fields = '__all__'
