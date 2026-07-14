from django.contrib import admin
from unfold.admin import ModelAdmin
from .models import PG, Room

@admin.register(PG)
class PGAdmin(ModelAdmin):
    list_display = ('name', 'address')
    search_fields = ('name', 'address')

@admin.register(Room)
class RoomAdmin(ModelAdmin):
    list_display = ('room_number', 'pg', 'capacity')
    list_filter = ('pg',)
    search_fields = ('room_number',)
