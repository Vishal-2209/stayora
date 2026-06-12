from django.contrib import admin
from .models import MealAnalyticsLog

@admin.register(MealAnalyticsLog)
class MealAnalyticsLogAdmin(admin.ModelAdmin):
    list_display = ('resident', 'meal_type', 'timestamp')
    list_filter = ('meal_type', 'timestamp')
    search_fields = ('resident__name',)
