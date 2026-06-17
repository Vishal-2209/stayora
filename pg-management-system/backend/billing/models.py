from django.db import models
from django.utils import timezone
from pgs.models import PG

class Subscription(models.Model):
    class PlanType(models.TextChoices):
        BASIC = 'BASIC', 'Basic'
        STANDARD = 'STANDARD', 'Standard'
        PREMIUM = 'PREMIUM', 'Premium'

    class StatusType(models.TextChoices):
        ACTIVE = 'ACTIVE', 'Active'
        EXPIRED = 'EXPIRED', 'Expired'
        CANCELLED = 'CANCELLED', 'Cancelled'

    pg = models.OneToOneField(PG, on_delete=models.CASCADE, related_name='subscription')
    plan = models.CharField(max_length=20, choices=PlanType.choices, default=PlanType.BASIC)
    status = models.CharField(max_length=20, choices=StatusType.choices, default=StatusType.ACTIVE)
    start_date = models.DateTimeField(default=timezone.now)
    end_date = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.pg.name} - {self.plan} ({self.status})"

    @property
    def is_active(self):
        if self.status != self.StatusType.ACTIVE:
            return False
        if self.end_date and self.end_date < timezone.now():
            return False
        return True

class SubscriptionHistory(models.Model):
    class ActionType(models.TextChoices):
        PURCHASE = 'PURCHASE', 'Purchase'
        UPGRADE = 'UPGRADE', 'Upgrade'
        DOWNGRADE = 'DOWNGRADE', 'Downgrade'
        RENEW = 'RENEW', 'Renew'
        CANCEL = 'CANCEL', 'Cancel'

    pg = models.ForeignKey(PG, on_delete=models.CASCADE, related_name='subscription_history')
    plan = models.CharField(max_length=20, choices=Subscription.PlanType.choices)
    action = models.CharField(max_length=20, choices=ActionType.choices)
    amount = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    timestamp = models.DateTimeField(auto_now_add=True)
    notes = models.TextField(blank=True, null=True)

    def __str__(self):
        return f"{self.pg.name} - {self.action} to {self.plan} at {self.timestamp}"
