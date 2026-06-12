from rest_framework import serializers
from .models import Attendance
from residents.serializers import ResidentSerializer

class AttendanceSerializer(serializers.ModelSerializer):
    resident_details = ResidentSerializer(source='resident', read_only=True)

    class Meta:
        model = Attendance
        fields = '__all__'
