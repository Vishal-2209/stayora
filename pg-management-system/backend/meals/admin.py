from django.contrib import admin
from .models import Meal, MealAttendance, Menu, MenuItem

@admin.register(Meal)
class MealAdmin(admin.ModelAdmin):
    list_display = ('name', 'time_slot', 'pg')
    list_filter = ('time_slot', 'pg')
    search_fields = ('name',)

@admin.register(MealAttendance)
class MealAttendanceAdmin(admin.ModelAdmin):
    list_display = ('resident', 'meal_type', 'date', 'timestamp')
    list_filter = ('date', 'meal_type')
    search_fields = ('resident__name',)


class MenuItemInline(admin.TabularInline):
    model = MenuItem
    extra = 1

@admin.register(Menu)
class MenuAdmin(admin.ModelAdmin):
    list_display = ('id', 'pg', 'day_of_week', 'meal_type')
    list_filter = ('day_of_week', 'meal_type', 'pg')
    inlines = [MenuItemInline]

@admin.register(MenuItem)
class MenuItemAdmin(admin.ModelAdmin):
    list_display = ('item_name', 'menu')
    search_fields = ('item_name',)

