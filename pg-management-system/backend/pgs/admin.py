from django.contrib import admin
from .models import PG, Room

@admin.register(PG)
class PGAdmin(admin.ModelAdmin):
    list_display = ('name', 'address')
    search_fields = ('name', 'address')

@admin.register(Room)
class RoomAdmin(admin.ModelAdmin):
    list_display = ('room_number', 'pg', 'capacity')
    list_filter = ('pg',)
    search_fields = ('room_number',)
