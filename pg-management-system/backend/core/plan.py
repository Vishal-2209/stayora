"""Plan entitlement helpers.

Every property carries exactly one Subscription row. A property is created on
the free BASIC tier (see pgs.views.PGViewSet.perform_create) and only moves up
once a payment is verified. These helpers answer one question: "is this
property allowed to use feature X?" , and every answer treats a missing,
expired or cancelled subscription as BASIC, so a lapse can never unlock a
paid feature.
"""

from django.db.models import Q
from django.utils import timezone

from billing.models import Subscription
from pgs.models import PG

# Higher rank = more features. Mirrors billing.models.Subscription.PlanType.
PLAN_RANK = {'BASIC': 1, 'STANDARD': 2, 'PREMIUM': 3}


def plan_rank(plan):
    """Rank of a plan name; anything unknown falls back to the free tier."""
    return PLAN_RANK.get(plan or 'BASIC', 1)


def _active_subs(pg_ids):
    """Active, in-date subscriptions for these properties."""
    return Subscription.objects.filter(
        pg_id__in=pg_ids,
        status=Subscription.StatusType.ACTIVE,
    ).filter(Q(end_date__isnull=True) | Q(end_date__gte=timezone.now()))


def effective_plan(pg_id):
    """The plan a property is actually on today.

    Returns 'BASIC' when there is no subscription row, or when the row is
    expired/cancelled: the free tier is the safe default, never the paid one.
    """
    if not pg_id:
        return 'BASIC'
    sub = _active_subs([pg_id]).first()
    return sub.plan if sub else 'BASIC'


def has_plan(pg_id, min_plan):
    """True when a property is entitled to a feature gated at ``min_plan``."""
    return plan_rank(effective_plan(pg_id)) >= plan_rank(min_plan)


def can_use(user, min_plan, pg_id=None):
    """Whether ``user`` may use a feature gated at ``min_plan`` in this context.

    ``pg_id`` pins the check to a single property: what managers and chefs
    always have, and what owners have once they pick one from a dropdown. Left
    empty for an owner it falls back to "any property I own qualifies", which
    is what the all-property dashboards and reports need.
    """
    if pg_id:
        return has_plan(pg_id, min_plan)
    return bool(scoped_pg_ids(user, min_plan))


def scoped_pg_ids(user, min_plan='BASIC'):
    """Property ids visible to ``user`` that also meet ``min_plan``.

    Owners see every property they own; managers and chefs are pinned to their
    own. Applying the plan filter here lets views intersect it with their own
    queryset scoping instead of re-deriving the subscription logic.
    """
    if user is None or not user.is_authenticated:
        return []

    if user.role == 'OWNER':
        base = list(PG.objects.filter(owner=user).values_list('id', flat=True))
    else:
        base = [user.pg_id] if user.pg_id else []

    # The free tier is already covered by the user's own scoping.
    if not base or plan_rank(min_plan) <= 1:
        return base

    needed = plan_rank(min_plan)
    entitled = {s.pg_id for s in _active_subs(base) if plan_rank(s.plan) >= needed}
    return [pg for pg in base if pg in entitled]


def ensure_pg_in_scope(user, pg, field='pg'):
    """Validate a tenant FK taken from a request payload.

    Raises ``ValidationError`` unless ``pg`` is a property ``user`` may write
    into: everything they own, or the single one they are assigned to.
    Payload FKs used to be trusted as-is, so a create could land rows inside
    a foreign property (and staff querysets would then never show them back
    to their real owner). ``None`` passes through — the models allow an
    unassigned row, and such a row is invisible to every scoped queryset.
    """
    if pg is None:
        return pg
    if pg.id not in scoped_pg_ids(user, 'BASIC'):
        from rest_framework import serializers
        raise serializers.ValidationError({field: 'You do not have access to this property.'})
    return pg
