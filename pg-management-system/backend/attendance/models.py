from django.db import models
from residents.models import Resident

class Attendance(models.Model):
    class ScanType(models.TextChoices):
        ENTRY = 'ENTRY', 'Entry'
        EXIT = 'EXIT', 'Exit'

    resident = models.ForeignKey(Resident, on_delete=models.CASCADE, related_name='attendances')
    timestamp = models.DateTimeField(auto_now_add=True, db_index=True)
    scan_type = models.CharField(max_length=10, choices=ScanType.choices, db_index=True)

    def __str__(self):
        return f"{self.resident.name} - {self.scan_type} at {self.timestamp}"

class FaceScanLog(models.Model):
    timestamp = models.DateTimeField(auto_now_add=True, db_index=True)
    resident = models.ForeignKey(Resident, on_delete=models.SET_NULL, null=True, blank=True, related_name='face_scan_logs')
    confidence = models.FloatField(null=True, blank=True)
    attendance_type = models.CharField(max_length=10, blank=True, null=True) # ENTRY, EXIT, or null
    status = models.CharField(max_length=20, default='SUCCESS', db_index=True) # SUCCESS, UNKNOWN, or DUPLICATE

    def __str__(self):
        res_name = self.resident.name if self.resident else "Unknown"
        return f"Scan at {self.timestamp} - {res_name} ({self.status})"
