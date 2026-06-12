from django.db import models
from residents.models import Resident

class MealAnalyticsLog(models.Model):
    resident = models.ForeignKey(Resident, on_delete=models.CASCADE)
    meal_type = models.CharField(max_length=50)
    timestamp = models.DateTimeField(auto_now_add=True)
    
    def __str__(self):
        return f"{self.resident.name} - {self.meal_type} at {self.timestamp}"
