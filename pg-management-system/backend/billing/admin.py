from django.contrib import admin
from unfold.admin import ModelAdmin
from .models import Subscription, SubscriptionHistory

@admin.register(Subscription)
class SubscriptionAdmin(ModelAdmin):
    list_display = ('pg', 'plan', 'status', 'start_date', 'end_date', 'updated_at')
    list_filter = ('plan', 'status')
    search_fields = ('pg__name',)

@admin.register(SubscriptionHistory)
class SubscriptionHistoryAdmin(ModelAdmin):
    list_display = ('pg', 'plan', 'action', 'amount', 'timestamp')
    list_filter = ('plan', 'action')
    search_fields = ('pg__name',)
