from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from rest_framework.routers import DefaultRouter
from .views import (
    CustomTokenObtainPairView, LogoutView, ProfileView, StaffViewSet, RegisterView,
    SignupStartView, SignupVerifyView, SignupResendView,
)

router = DefaultRouter()
router.register(r'staff', StaffViewSet, basename='staff')

urlpatterns = [
    path('register/', RegisterView.as_view(), name='register'),
    path('login/', CustomTokenObtainPairView.as_view(), name='login'),
    path('logout/', LogoutView.as_view(), name='logout'),
    path('refresh/', TokenRefreshView.as_view(), name='refresh'),
    path('profile/', ProfileView.as_view(), name='profile'),
    # Phone-OTP signup
    path('signup/start/', SignupStartView.as_view(), name='signup-start'),
    path('signup/verify/', SignupVerifyView.as_view(), name='signup-verify'),
    path('signup/resend/', SignupResendView.as_view(), name='signup-resend'),
] + router.urls
