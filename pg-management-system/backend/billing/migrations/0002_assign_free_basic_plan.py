# Backfill the free Basic plan for every property created before plans were
# tied to a property. Without this, pre-existing rows have no Subscription at
# all, which the entitlement helpers would (correctly) read as Basic , but the
# owner would see "No Active Subscription" in Billing and have no way to renew.
from django.db import migrations
from django.utils import timezone


def assign_free_plan(apps, schema_editor):
    Subscription = apps.get_model('billing', 'Subscription')
    SubscriptionHistory = apps.get_model('billing', 'SubscriptionHistory')
    PG = apps.get_model('pgs', 'PG')

    for pg in PG.objects.all().iterator():
        if Subscription.objects.filter(pg_id=pg.id).exists():
            continue
        Subscription.objects.create(
            pg_id=pg.id,
            plan='BASIC',
            status='ACTIVE',
            # Basic never expires, so leave end_date NULL.
            end_date=None,
            start_date=timezone.now(),
        )
        SubscriptionHistory.objects.create(
            pg_id=pg.id,
            plan='BASIC',
            action='PURCHASE',
            amount=0,
            notes='Free Basic plan assigned to pre-existing property.',
        )


def remove_backfilled_plans(apps, schema_editor):
    """Reverse only the rows this migration wrote, leaving paid ones intact."""
    Subscription = apps.get_model('billing', 'Subscription')
    Subscription.objects.filter(plan='BASIC', end_date__isnull=True).delete()


class Migration(migrations.Migration):

    dependencies = [
        ('billing', '0001_initial'),
        ('pgs', '0003_pg_owner'),
    ]

    operations = [
        migrations.RunPython(assign_free_plan, remove_backfilled_plans),
    ]
