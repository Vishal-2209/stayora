from rest_framework import serializers
from .models import Meal

class MealSerializer(serializers.ModelSerializer):
    pg_name = serializers.CharField(source='pg.name', read_only=True)

    class Meta:
        model = Meal
        fields = '__all__'
