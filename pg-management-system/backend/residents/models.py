from django.db import models
from pgs.models import Room

class Resident(models.Model):
    class Status(models.TextChoices):
        ACTIVE = 'ACTIVE', 'Active'
        LEFT = 'LEFT', 'Left'

    name = models.CharField(max_length=255)
    phone = models.CharField(max_length=20)
    email = models.EmailField(blank=True, null=True)
    user = models.OneToOneField('accounts.User', on_delete=models.CASCADE, null=True, blank=True, related_name='resident_profile')
    joining_date = models.DateField(auto_now_add=True)
    room = models.ForeignKey(Room, on_delete=models.SET_NULL, null=True, blank=True, related_name='residents')
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIVE)
    face_embedding = models.JSONField(blank=True, null=True, help_text="Stored as a list of floats")

    def __str__(self):
        return self.name

class ResidentImage(models.Model):
    resident = models.ForeignKey(Resident, on_delete=models.CASCADE, related_name='images')
    image = models.ImageField(upload_to='resident_faces/')
    uploaded_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Image for {self.resident.name}"
