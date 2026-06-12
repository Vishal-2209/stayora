from django.contrib import admin
from .models import Meal, MealAttendance

@admin.register(Meal)
class MealAdmin(admin.ModelAdmin):
    list_display = ('name', 'time_slot', 'pg')
    list_filter = ('time_slot', 'pg')
    search_fields = ('name',)

@admin.register(MealAttendance)
class MealAttendanceAdmin(admin.ModelAdmin):
    list_display = ('resident', 'meal', 'date', 'will_eat')
    list_filter = ('date', 'will_eat', 'meal')
    search_fields = ('resident__name',)
