from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.tokens import RefreshToken
from django.conf import settings
from .serializers import CustomTokenObtainPairSerializer, UserSerializer, StaffSerializer, RegisterSerializer
from .models import PhoneOTP
from .sms import normalize_phone, is_valid_phone, send_otp
from django.contrib.auth import get_user_model
from django.utils import timezone
from datetime import timedelta
import hashlib
import hmac
import logging
import secrets
from rest_framework import viewsets
from rest_framework.exceptions import PermissionDenied

User = get_user_model()
logger = logging.getLogger(__name__)

class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer

class RegisterView(APIView):
    permission_classes = () # Allow any

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            return Response({
                "user": UserSerializer(user).data,
                "message": "User created successfully."
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# ─── Phone-OTP signup ────────────────────────────────────────────────────────
# Three steps, all anonymous:
#   POST /api/signup/start/   {phone, email, password} -> sends the SMS
#   POST /api/signup/verify/  {phone, code}            -> creates the account
#   POST /api/signup/resend/  {phone}                  -> new code, throttled

def _hash_code(phone, code):
    """Per-phone salt so identical codes for different numbers hash differently."""
    secret = (settings.SMS_API_KEY or 'dev-only-otp-salt').encode('utf-8')
    return hmac.new(secret, f'{phone}:{code}'.encode('utf-8'), hashlib.sha256).hexdigest()


def _new_code():
    # secrets.randbelow, not random.randint: the code must be unguessable.
    return f'{secrets.randbelow(1_000_000):06d}'


def _issue_otp(phone, purpose='SIGNUP'):
    """Create a fresh code row and return it. Caller handles the SMS send."""
    # A resend invalidates every earlier code for this phone, so only the most
    # recent one can ever be accepted.
    PhoneOTP.objects.filter(phone=phone, purpose=purpose, consumed_at__isnull=True).update(
        consumed_at=timezone.now()
    )
    code = _new_code()
    now = timezone.now()
    return PhoneOTP.objects.create(
        phone=phone,
        code_hash=_hash_code(phone, code),
        purpose=purpose,
        expires_at=now + timedelta(minutes=PhoneOTP.TTL_MINUTES),
    ), code


class SignupStartView(APIView):
    permission_classes = ()

    def post(self, request):
        phone = normalize_phone(request.data.get('phone'))
        email = (request.data.get('email') or '').strip().lower()
        password = request.data.get('password') or ''

        if not is_valid_phone(phone):
            return Response({'error': 'Enter a valid 10-digit mobile number.'},
                            status=status.HTTP_400_BAD_REQUEST)
        if not email or '@' not in email:
            return Response({'error': 'Enter a valid email address.'},
                            status=status.HTTP_400_BAD_REQUEST)
        if len(password) < 6:
            return Response({'error': 'Password must be at least 6 characters.'},
                            status=status.HTTP_400_BAD_REQUEST)

        if User.objects.filter(email=email).exists():
            return Response({'error': 'An account with this email already exists.'},
                            status=status.HTTP_400_BAD_REQUEST)
        if User.objects.filter(phone=phone).exists():
            return Response({'error': 'An account with this phone number already exists.'},
                            status=status.HTTP_400_BAD_REQUEST)

        # Resend throttle: one SMS per phone per cooldown window.
        last = PhoneOTP.latest_for(phone)
        if last and timezone.now() - last.created_at < timedelta(seconds=PhoneOTP.RESEND_COOLDOWN_SECONDS):
            wait = PhoneOTP.RESEND_COOLDOWN_SECONDS - int((timezone.now() - last.created_at).total_seconds())
            return Response({'error': f'Please wait {wait}s before requesting another code.',
                             'retry_after': wait},
                            status=status.HTTP_429_TOO_MANY_REQUESTS)

        _, code = _issue_otp(phone)
        ok, detail = send_otp(phone, code)
        if not ok:
            return Response({'error': detail}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        return Response({'message': 'OTP sent successfully', 'phone': phone},
                        status=status.HTTP_200_OK)


class SignupVerifyView(APIView):
    permission_classes = ()

    def post(self, request):
        phone = normalize_phone(request.data.get('phone'))
        code = (request.data.get('code') or '').strip()
        email = (request.data.get('email') or '').strip().lower()
        password = request.data.get('password') or ''

        if not is_valid_phone(phone) or not code:
            return Response({'error': 'Phone and code are required.'},
                            status=status.HTTP_400_BAD_REQUEST)

        otp = PhoneOTP.latest_for(phone)
        if otp is None or otp.is_consumed:
            return Response({'error': 'No active code for this number. Please start again.'},
                            status=status.HTTP_400_BAD_REQUEST)
        if otp.is_expired:
            return Response({'error': 'This code has expired. Please request a new one.'},
                            status=status.HTTP_400_BAD_REQUEST)
        if otp.attempts >= PhoneOTP.MAX_ATTEMPTS:
            return Response({'error': 'Too many wrong attempts. Please request a new code.'},
                            status=status.HTTP_400_BAD_REQUEST)

        if not hmac.compare_digest(otp.code_hash, _hash_code(phone, code)):
            otp.attempt_used()
            remaining = PhoneOTP.MAX_ATTEMPTS - otp.attempts
            if remaining <= 0:
                return Response({'error': 'Too many wrong attempts. Please request a new code.'},
                                status=status.HTTP_400_BAD_REQUEST)
            return Response({'error': f'Incorrect code. {remaining} attempt(s) left.',
                             'attempts_left': remaining},
                            status=status.HTTP_400_BAD_REQUEST)

        # Code is correct , but the payload must still be complete and unique,
        # otherwise a correct code alone would create a half-registered account.
        if not email or '@' not in email or len(password) < 6:
            return Response({'error': 'Email and a password of at least 6 characters are required.'},
                            status=status.HTTP_400_BAD_REQUEST)
        if User.objects.filter(email=email).exists():
            return Response({'error': 'An account with this email already exists.'},
                            status=status.HTTP_400_BAD_REQUEST)
        if User.objects.filter(phone=phone).exists():
            return Response({'error': 'An account with this phone number already exists.'},
                            status=status.HTTP_400_BAD_REQUEST)

        otp.consumed_at = timezone.now()
        otp.save(update_fields=['consumed_at'])

        # The email's local part keeps signup friction-free: no username field
        # is ever shown, so derive one that is guaranteed unique.
        base = email.split('@')[0][:140] or 'user'
        username = base
        if User.objects.filter(username=username).exists():
            username = f'{base}{secrets.randbelow(9000) + 1000}'

        user = User.objects.create_user(
            username=username,
            email=email,
            password=password,
            phone=phone,
            role=User.Role.OWNER,
        )

        refresh = RefreshToken.for_user(user)
        return Response({
            'message': 'Account created successfully.',
            'user': UserSerializer(user).data,
            'access': str(refresh.access_token),
            'refresh': str(refresh),
        }, status=status.HTTP_201_CREATED)


class SignupResendView(APIView):
    permission_classes = ()

    def post(self, request):
        phone = normalize_phone(request.data.get('phone'))
        if not is_valid_phone(phone):
            return Response({'error': 'Enter a valid 10-digit mobile number.'},
                            status=status.HTTP_400_BAD_REQUEST)

        last = PhoneOTP.latest_for(phone)
        if last and timezone.now() - last.created_at < timedelta(seconds=PhoneOTP.RESEND_COOLDOWN_SECONDS):
            wait = PhoneOTP.RESEND_COOLDOWN_SECONDS - int((timezone.now() - last.created_at).total_seconds())
            return Response({'error': f'Please wait {wait}s before requesting another code.',
                             'retry_after': wait},
                            status=status.HTTP_429_TOO_MANY_REQUESTS)

        _, code = _issue_otp(phone)
        ok, detail = send_otp(phone, code)
        if not ok:
            return Response({'error': detail}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        return Response({'message': 'OTP sent successfully', 'phone': phone},
                        status=status.HTTP_200_OK)


class LogoutView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request):
        try:
            refresh_token = request.data["refresh"]
            token = RefreshToken(refresh_token)
            token.blacklist()
            return Response(status=status.HTTP_205_RESET_CONTENT)
        except Exception:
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
        
        # Owner can see staff members assigned to their PGs
        return User.objects.select_related('pg').filter(role__in=[User.Role.MANAGER, User.Role.CHEF], pg__owner=user)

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

