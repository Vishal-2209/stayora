from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from .models import PG, Room
from .serializers import PGSerializer, RoomSerializer
from core.permissions import IsOwnerOrManager

class PGViewSet(viewsets.ModelViewSet):
    queryset = PG.objects.all()
    serializer_class = PGSerializer
    permission_classes = [IsAuthenticated, IsOwnerOrManager]

class RoomViewSet(viewsets.ModelViewSet):
    queryset = Room.objects.all()
    serializer_class = RoomSerializer
    permission_classes = [IsAuthenticated, IsOwnerOrManager]

    def get_queryset(self):
        queryset = Room.objects.all()
        pg_id = self.request.query_params.get('pg', None)
        if pg_id is not None:
            queryset = queryset.filter(pg_id=pg_id)
        return queryset
