from django.contrib import admin
from unfold.admin import ModelAdmin
from .models import Resident

@admin.register(Resident)
class ResidentAdmin(ModelAdmin):
    list_display = ('name', 'phone', 'room', 'status')
    list_filter = ('status', 'room__pg')
    search_fields = ('name', 'phone', 'email')
