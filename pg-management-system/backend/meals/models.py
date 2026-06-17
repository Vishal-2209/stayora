from django.db import models
from django.utils import timezone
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
    class MealType(models.TextChoices):
        BREAKFAST = 'BREAKFAST', 'Breakfast'
        LUNCH = 'LUNCH', 'Lunch'
        DINNER = 'DINNER', 'Dinner'

    resident = models.ForeignKey(Resident, on_delete=models.CASCADE, related_name='meal_attendances')
    meal_type = models.CharField(max_length=20, choices=MealType.choices, default=MealType.BREAKFAST)
    date = models.DateField()
    timestamp = models.DateTimeField(default=timezone.now)

    class Meta:
        unique_together = ('resident', 'meal_type', 'date')

    def __str__(self):
        return f"{self.resident.name} - {self.meal_type} on {self.date}"


class Menu(models.Model):
    class MealType(models.TextChoices):
        BREAKFAST = 'BREAKFAST', 'Breakfast'
        LUNCH = 'LUNCH', 'Lunch'
        DINNER = 'DINNER', 'Dinner'

    class DayOfWeek(models.TextChoices):
        MONDAY = 'MONDAY', 'Monday'
        TUESDAY = 'TUESDAY', 'Tuesday'
        WEDNESDAY = 'WEDNESDAY', 'Wednesday'
        THURSDAY = 'THURSDAY', 'Thursday'
        FRIDAY = 'FRIDAY', 'Friday'
        SATURDAY = 'SATURDAY', 'Saturday'
        SUNDAY = 'SUNDAY', 'Sunday'

    pg = models.ForeignKey('pgs.PG', on_delete=models.CASCADE, related_name='menus', null=True, blank=True)
    meal_type = models.CharField(max_length=20, choices=MealType.choices)
    day_of_week = models.CharField(max_length=20, choices=DayOfWeek.choices)

    class Meta:
        unique_together = ('pg', 'day_of_week', 'meal_type')

    def __str__(self):
        pg_name = self.pg.name if self.pg else "Global"
        return f"{pg_name} - {self.day_of_week} {self.meal_type}"


class MenuItem(models.Model):
    menu = models.ForeignKey(Menu, on_delete=models.CASCADE, related_name='items')
    item_name = models.CharField(max_length=255)

    def __str__(self):
        return f"{self.item_name} ({self.menu})"

