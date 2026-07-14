from django.contrib import admin
from unfold.admin import ModelAdmin
from .models import MealAnalyticsLog

@admin.register(MealAnalyticsLog)
class MealAnalyticsLogAdmin(ModelAdmin):
    list_display = ('resident', 'meal_type', 'timestamp')
    list_filter = ('meal_type', 'timestamp')
    search_fields = ('resident__name',)
