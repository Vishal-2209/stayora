from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from .models import Resident, ResidentImage
from .serializers import ResidentSerializer, ResidentImageSerializer
from core.permissions import IsOwnerOrManager
from django_filters.rest_framework import DjangoFilterBackend

class ResidentViewSet(viewsets.ModelViewSet):
    queryset = Resident.objects.all()
    serializer_class = ResidentSerializer
    permission_classes = [IsAuthenticated, IsOwnerOrManager]
    filter_backends = [filters.SearchFilter, DjangoFilterBackend]
    search_fields = ['name', 'phone', 'email']
    filterset_fields = ['status', 'room', 'room__pg']

    def get_queryset(self):
        queryset = Resident.objects.select_related('room', 'room__pg').prefetch_related('images')
        if self.request.user.role == 'OWNER':
            return queryset.filter(room__pg__owner=self.request.user)
        return queryset.filter(room__pg_id=self.request.user.pg_id)

    def create(self, request, *args, **kwargs):
        from django.db import transaction
        
        image_file = request.FILES.get('image')
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        try:
            with transaction.atomic():
                resident = serializer.save()
                
                if image_file:
                    resident_image = ResidentImage.objects.create(resident=resident, image=image_file)
                    from .face_utils import get_face_embedding
                    embedding, error = get_face_embedding(resident_image.image.path)
                    
                    if error:
                        raise Exception(f"Face Error: {error}")
                    
                    resident.face_embedding = embedding
                    resident.save()
                    
            return Response(self.get_serializer(resident).data, status=status.HTTP_201_CREATED)
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['post'])
    def upload_image(self, request, pk=None):
        resident = self.get_object()
        image_file = request.FILES.get('image')
        if not image_file:
            return Response({'error': 'No image provided'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Save image first to get a path
        resident_image = ResidentImage.objects.create(resident=resident, image=image_file)
        
        # Process face embedding
        from .face_utils import get_face_embedding, average_embeddings
        embedding, error = get_face_embedding(resident_image.image.path)
        
        if error:
            resident_image.delete() # Revert if invalid
            return Response({'error': error}, status=status.HTTP_400_BAD_REQUEST)

        # Recalculate average embedding
        all_images = resident.images.all()
        embeddings = []
        for img in all_images:
            emb, err = get_face_embedding(img.image.path)
            if not err and emb:
                embeddings.append(emb)
        
        if embeddings:
            resident.face_embedding = average_embeddings(embeddings)
            resident.save()

        return Response(ResidentImageSerializer(resident_image).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['delete'])
    def delete_image(self, request, pk=None):
        image_id = request.data.get('image_id')
        if not image_id:
            return Response({'error': 'No image_id provided'}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            resident = self.get_object()
            image = ResidentImage.objects.get(id=image_id, resident=resident)
            image.delete()
            
            # Recalculate average embedding
            from .face_utils import get_face_embedding, average_embeddings
            all_images = resident.images.all()
            embeddings = []
            for img in all_images:
                emb, err = get_face_embedding(img.image.path)
                if not err and emb:
                    embeddings.append(emb)
            
            resident.face_embedding = average_embeddings(embeddings) if embeddings else None
            resident.save()

            return Response(status=status.HTTP_204_NO_CONTENT)
        except ResidentImage.DoesNotExist:
            return Response({'error': 'Image not found'}, status=status.HTTP_404_NOT_FOUND)
