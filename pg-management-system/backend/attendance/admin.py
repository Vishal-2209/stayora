from django.contrib import admin
from .models import Attendance

@admin.register(Attendance)
class AttendanceAdmin(admin.ModelAdmin):
    list_display = ('resident', 'timestamp', 'scan_type')
    list_filter = ('scan_type', 'timestamp')
    search_fields = ('resident__name',)
