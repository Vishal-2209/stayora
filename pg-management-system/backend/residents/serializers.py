from rest_framework import serializers
from .models import Resident, ResidentImage
from pgs.serializers import RoomSerializer
from core.plan import ensure_pg_in_scope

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
        # Embeddings are computed server-side from uploaded photos. Writable
        # here, anyone could attach a prepared face to any resident record.
        read_only_fields = ('face_embedding',)

    def validate_room(self, value):
        # A resident filed into a foreign property's room lives in someone
        # else's data while never showing up in the caller's own lists.
        request = self.context.get('request')
        if value is not None and request:
            ensure_pg_in_scope(request.user, value.pg, field='room')
        return value
