from django.contrib import admin
from unfold.admin import ModelAdmin
from .models import Attendance, FaceScanLog

@admin.register(Attendance)
class AttendanceAdmin(ModelAdmin):
    list_display = ('resident', 'timestamp', 'scan_type')
    list_filter = ('scan_type', 'timestamp')
    search_fields = ('resident__name',)

@admin.register(FaceScanLog)
class FaceScanLogAdmin(ModelAdmin):
    list_display = ('timestamp', 'resident', 'confidence', 'attendance_type', 'status')
    list_filter = ('status', 'timestamp', 'attendance_type')
    search_fields = ('resident__name', 'status')
