from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils import timezone


class User(AbstractUser):
    class Role(models.TextChoices):
        OWNER = 'OWNER', 'Owner'
        CHEF = 'CHEF', 'Chef'
        MANAGER = 'MANAGER', 'Manager'

    role = models.CharField(max_length=20, choices=Role.choices, default=Role.MANAGER)
    pg = models.ForeignKey('pgs.PG', on_delete=models.SET_NULL, null=True, blank=True, related_name='staff')
    email = models.EmailField(unique=True)
    # E.164-ish, digits only after normalisation (e.g. "919876543210").
    phone = models.CharField(max_length=15, blank=True, db_index=True)

    def __str__(self):
        return f"{self.username} - {self.role}"


class PhoneOTP(models.Model):
    """Short-lived login/signup code for one phone number.

    Only the hash is stored, so a leaked DB row cannot be replayed as a code.
    Codes expire after 5 minutes, are limited to 3 wrong attempts, and a given
    phone may only request a new code once every 60 seconds: that throttle is
    what keeps the SMS endpoint from becoming a free messaging relay.
    """

    phone = models.CharField(max_length=15, db_index=True)
    code_hash = models.CharField(max_length=64)
    attempts = models.PositiveSmallIntegerField(default=0)
    purpose = models.CharField(max_length=20, default='SIGNUP')
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    consumed_at = models.DateTimeField(null=True, blank=True)

    # Tunables kept on the model so tests can shorten them without patching
    # module globals.
    TTL_MINUTES = 5
    MAX_ATTEMPTS = 3
    RESEND_COOLDOWN_SECONDS = 60

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"PhoneOTP({self.phone}, {self.purpose})"

    @property
    def is_consumed(self):
        return self.consumed_at is not None

    @property
    def is_expired(self):
        return timezone.now() >= self.expires_at

    @property
    def is_valid(self):
        return not self.is_consumed and not self.is_expired and self.attempts < self.MAX_ATTEMPTS

    @classmethod
    def latest_for(cls, phone, purpose='SIGNUP'):
        return cls.objects.filter(phone=phone, purpose=purpose).first()

    def attempt_used(self):
        self.attempts += 1
        self.save(update_fields=['attempts'])
