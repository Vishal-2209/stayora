from django.contrib import admin
from .models import Resident

@admin.register(Resident)
class ResidentAdmin(admin.ModelAdmin):
    list_display = ('name', 'phone', 'room', 'status')
    list_filter = ('status', 'room__pg')
    search_fields = ('name', 'phone', 'email')
