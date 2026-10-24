from rest_framework import serializers, exceptions
from django.contrib.auth import get_user_model
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

User = get_user_model()

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'phone', 'role', 'first_name', 'last_name')
        read_only_fields = ('id',)

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=True)

    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'password', 'first_name', 'last_name', 'role')

    def create(self, validated_data):
        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data.get('email', ''),
            password=validated_data['password'],
            first_name=validated_data.get('first_name', ''),
            last_name=validated_data.get('last_name', ''),
            role=validated_data.get('role', User.Role.OWNER)
        )
        return user

class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Accepts either an email or a username in the `username` field.

    Sign-up never asks for a username any more (it derives one from the email),
    so the login form sends an email address. The field name stays `username`
    because that is what SimpleJWT validates against.
    """

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        # Add custom claims
        token['role'] = user.role
        return token

    def validate(self, attrs):
        identifier = (attrs.get(self.username_field) or '').strip()
        if identifier and '@' in identifier:
            user = User.objects.filter(email__iexact=identifier).first()
            # Both branches raise AuthenticationFailed (401), not ValidationError
            # (400): a differing status code would let anyone probe which email
            # addresses are registered.
            if user is not None and not user.check_password(attrs.get('password', '')):
                raise exceptions.AuthenticationFailed(self.error_messages['no_active_account'])
            if user is not None:
                # SimpleJWT looks the user up by username; swap it in so the
                # rest of the flow (and the token subject) stays unchanged.
                attrs[self.username_field] = user.username

        data = super().validate(attrs)
        data['user'] = UserSerializer(self.user).data
        return data

class StaffSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=False)

    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'role', 'first_name', 'last_name', 'pg', 'password')
        read_only_fields = ('id',)

    def create(self, validated_data):
        password = validated_data.pop('password', None)
        user = super().create(validated_data)
        if password:
            user.set_password(password)
            user.save()
        return user

    def update(self, instance, validated_data):
        password = validated_data.pop('password', None)
        user = super().update(instance, validated_data)
        if password:
            user.set_password(password)
            user.save()
        return user
