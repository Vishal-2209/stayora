from django.db import models
from residents.models import Resident

class Attendance(models.Model):
    class ScanType(models.TextChoices):
        ENTRY = 'ENTRY', 'Entry'
        EXIT = 'EXIT', 'Exit'

    resident = models.ForeignKey(Resident, on_delete=models.CASCADE, related_name='attendances')
    timestamp = models.DateTimeField(auto_now_add=True)
    scan_type = models.CharField(max_length=10, choices=ScanType.choices)

    def __str__(self):
        return f"{self.resident.name} - {self.scan_type} at {self.timestamp}"
