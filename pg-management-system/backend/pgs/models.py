from django.db import models
from django.conf import settings

class PG(models.Model):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='owned_pgs', null=True, blank=True)
    class GenderType(models.TextChoices):
        MALE = 'MALE', 'Male'
        FEMALE = 'FEMALE', 'Female'
        COED = 'COED', 'Co-ed'

    name = models.CharField(max_length=255)
    address = models.TextField()
    capacity = models.PositiveIntegerField()

    # Detailed specifications
    manager_name = models.CharField(max_length=255, blank=True, null=True)
    manager_phone = models.CharField(max_length=20, blank=True, null=True)
    manager_email = models.EmailField(blank=True, null=True)
    
    gender_type = models.CharField(max_length=10, choices=GenderType.choices, default=GenderType.COED)
    amenities = models.TextField(blank=True, null=True, help_text="List of amenities provided (e.g., WiFi, AC, Food, Laundry)")
    rules = models.TextField(blank=True, null=True, help_text="PG Rules and Regulations")

    def __str__(self):
        return self.name

class Room(models.Model):
    pg = models.ForeignKey(PG, on_delete=models.CASCADE, related_name='rooms')
    room_number = models.CharField(max_length=50)
    floor = models.IntegerField()
    capacity = models.PositiveIntegerField()

    class Meta:
        unique_together = ('pg', 'room_number')

    def __str__(self):
        return f"{self.pg.name} - Room {self.room_number}"
