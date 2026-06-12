from django.db import models
from residents.models import Resident

class Meal(models.Model):
    class TimeSlot(models.TextChoices):
        BREAKFAST = 'BREAKFAST', 'Breakfast'
        LUNCH = 'LUNCH', 'Lunch'
        DINNER = 'DINNER', 'Dinner'

    name = models.CharField(max_length=100)
    time_slot = models.CharField(max_length=20, choices=TimeSlot.choices)
    pg = models.ForeignKey('pgs.PG', on_delete=models.CASCADE, related_name='meals', null=True, blank=True)

    def __str__(self):
        return f"{self.name} ({self.time_slot})"

class MealAttendance(models.Model):
    class WillEat(models.TextChoices):
        YES = 'YES', 'Yes'
        NO = 'NO', 'No'
        UNKNOWN = 'UNKNOWN', 'Unknown'

    resident = models.ForeignKey(Resident, on_delete=models.CASCADE, related_name='meal_attendances')
    meal = models.ForeignKey(Meal, on_delete=models.CASCADE, related_name='attendances')
    date = models.DateField()
    will_eat = models.CharField(max_length=10, choices=WillEat.choices, default=WillEat.UNKNOWN)

    class Meta:
        unique_together = ('resident', 'meal', 'date')

    def __str__(self):
        return f"{self.resident.name} - {self.meal.name} on {self.date}: {self.will_eat}"
