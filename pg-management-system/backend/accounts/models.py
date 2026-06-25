from django.contrib.auth.models import AbstractUser
from django.db import models

class User(AbstractUser):
    class Role(models.TextChoices):
        OWNER = 'OWNER', 'Owner'
        CHEF = 'CHEF', 'Chef'
        MANAGER = 'MANAGER', 'Manager'
        TENANT = 'TENANT', 'Tenant'
    
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.MANAGER)
    pg = models.ForeignKey('pgs.PG', on_delete=models.SET_NULL, null=True, blank=True, related_name='staff')
    email = models.EmailField(unique=True)

    def __str__(self):
        return f"{self.username} - {self.role}"
