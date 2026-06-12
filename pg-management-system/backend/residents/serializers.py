from rest_framework import serializers
from .models import Resident, ResidentImage
from pgs.serializers import RoomSerializer

class ResidentImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ResidentImage
        fields = ['id', 'image', 'uploaded_at']

class ResidentSerializer(serializers.ModelSerializer):
    images = ResidentImageSerializer(many=True, read_only=True)
    room_details = RoomSerializer(source='room', read_only=True)

    class Meta:
        model = Resident
        fields = '__all__'
