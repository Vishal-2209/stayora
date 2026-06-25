from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.tokens import RefreshToken
from .serializers import CustomTokenObtainPairSerializer, UserSerializer
from django.contrib.auth import get_user_model
from django.db import transaction
from residents.models import Resident, ResidentImage
from residents.face_utils import get_face_embedding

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

class RegisterView(APIView):
    def post(self, request):
        data = request.data
        username = data.get('username')
        email = data.get('email')
        password = data.get('password')
        name = data.get('name')
        phone = data.get('phone')
        image_file = request.FILES.get('image')

        if not all([username, email, password, name, phone, image_file]):
            return Response({'error': 'Please provide all required fields, including the face image.'}, status=status.HTTP_400_BAD_REQUEST)
        
        if User.objects.filter(username=username).exists():
            return Response({'error': 'Username already exists.'}, status=status.HTTP_400_BAD_REQUEST)
        
        if User.objects.filter(email=email).exists():
            return Response({'error': 'Email already exists.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            with transaction.atomic():
                # 1. Create User
                user = User.objects.create_user(
                    username=username,
                    email=email,
                    password=password,
                    role=User.Role.TENANT
                )
                
                # 2. Create Resident Profile (unassigned to PG/Room initially)
                resident = Resident.objects.create(
                    user=user,
                    name=name,
                    phone=phone,
                    email=email,
                    status=Resident.Status.ACTIVE
                )
                
                # 3. Handle Face Embedding
                resident_image = ResidentImage.objects.create(resident=resident, image=image_file)
                embedding, error = get_face_embedding(resident_image.image.path)
                
                if error:
                    raise Exception(f"Face Error: {error}")
                
                resident.face_embedding = embedding
                resident.save()

            return Response({'message': 'Registration successful! You can now log in.'}, status=status.HTTP_201_CREATED)
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)
