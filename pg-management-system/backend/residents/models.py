from django.db import models
from pgs.models import Room

class Resident(models.Model):
    class Status(models.TextChoices):
        ACTIVE = 'ACTIVE', 'Active'
        LEFT = 'LEFT', 'Left'

    name = models.CharField(max_length=255)
    phone = models.CharField(max_length=20)
    email = models.EmailField(blank=True, null=True)
    
    # Detailed Information
    date_of_birth = models.DateField(blank=True, null=True)
    blood_group = models.CharField(max_length=5, blank=True, null=True)
    emergency_contact_name = models.CharField(max_length=255, blank=True, null=True)
    emergency_contact_phone = models.CharField(max_length=20, blank=True, null=True)
    permanent_address = models.TextField(blank=True, null=True)
    
    # ID Proof
    id_proof_type = models.CharField(max_length=50, blank=True, null=True, help_text="e.g., Aadhar, PAN, Passport")
    id_proof_number = models.CharField(max_length=100, blank=True, null=True)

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
