from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.tokens import RefreshToken
from .serializers import CustomTokenObtainPairSerializer, UserSerializer, StaffSerializer
from django.contrib.auth import get_user_model
from rest_framework import viewsets
from rest_framework.exceptions import PermissionDenied

User = get_user_model()

class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer

class LogoutView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request):
        try:
            refresh_token = request.data["refresh"]
            token = RefreshToken(refresh_token)
            token.blacklist()
            return Response(status=status.HTTP_205_RESET_CONTENT)
        except Exception as e:
            return Response(status=status.HTTP_400_BAD_REQUEST)

class ProfileView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        serializer = UserSerializer(request.user)
        return Response(serializer.data)

class StaffViewSet(viewsets.ModelViewSet):
    serializer_class = StaffSerializer
    permission_classes = (IsAuthenticated,)

    def get_queryset(self):
        user = self.request.user
        if user.role != User.Role.OWNER:
            return User.objects.none()
        
        # Owner can see all staff members (Managers and Chefs)
        return User.objects.filter(role__in=[User.Role.MANAGER, User.Role.CHEF])

    def perform_create(self, serializer):
        if self.request.user.role != User.Role.OWNER:
            raise PermissionDenied("Only owners can create staff.")
        
        role = serializer.validated_data.get('role')
        if role not in [User.Role.MANAGER, User.Role.CHEF]:
            raise PermissionDenied("Staff role must be MANAGER or CHEF.")
            
        serializer.save()

    def perform_update(self, serializer):
        if self.request.user.role != User.Role.OWNER:
            raise PermissionDenied("Only owners can update staff.")
            
        role = serializer.validated_data.get('role', getattr(serializer.instance, 'role', None))
        if role not in [User.Role.MANAGER, User.Role.CHEF]:
            raise PermissionDenied("Staff role must be MANAGER or CHEF.")
            
        serializer.save()

