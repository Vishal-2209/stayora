from rest_framework import permissions

from .exceptions import PaymentRequired
from .plan import scoped_pg_ids


class RequiresPlan(permissions.BasePermission):
    """Feature gate for anything behind a paid plan.

    An owner qualifies if any property they own is on the required plan; a
    manager or chef qualifies only if their own property is. Resolved per
    request so a cancelled or expired subscription locks the feature again
    without needing a cache-busting hook.

    Subclass and set ``min_plan`` rather than passing it as an argument: DRF
    instantiates whatever sits in ``permission_classes``, so the gate has to be
    a class.

    Raises :class:`core.exceptions.PaymentRequired` rather than returning
    ``False`` so a gated endpoint answers 402 whether it is a viewset or one of
    the function views, and the frontend only has to look for one status code.
    """

    min_plan = 'STANDARD'

    def has_permission(self, request, view):
        user = request.user
        if not (user and user.is_authenticated):
            return False
        if not scoped_pg_ids(user, self.min_plan):
            raise PaymentRequired()
        return True


class RequiresStandardPlan(RequiresPlan):
    """Weekly menus, grocery inventory, consumption rules and stock alerts."""
    min_plan = 'STANDARD'


class RequiresPremiumPlan(RequiresPlan):
    """Face recognition, analytics, reports and meal prediction."""
    min_plan = 'PREMIUM'


class PlanScopedQuerysetMixin:
    """Narrows a viewset's queryset to the properties the plan unlocks.

    ``RequiresPlan`` stops a free account from reaching the endpoint at all,
    but an owner on a mixed account (one Standard property, one Basic) would
    still pass it. This intersects the view's own scoping with the entitled
    property ids so that account can never read the Basic property's data
    through a paid module.

    Views implement :meth:`base_queryset` with their own owner/property
    scoping; this mixin owns ``get_queryset`` so the plan filter cannot be
    accidentally shadowed by a subclass redefining it.
    """

    min_plan = 'BASIC'
    # Field on the model that points at the property, e.g. 'pg' or
    # 'inventory_item__pg'.
    pg_path = 'pg'

    def base_queryset(self):
        raise NotImplementedError

    def get_queryset(self):
        qs = self.base_queryset()
        allowed = scoped_pg_ids(self.request.user, self.min_plan)
        return qs.filter(**{f'{self.pg_path}__in': allowed}).distinct()


class IsOwner(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role == 'OWNER')

class IsChef(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role == 'CHEF')

class IsManager(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role == 'MANAGER')

class IsOwnerOrManager(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role in ['OWNER', 'MANAGER'])

class IsStaffOrChef(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role in ['OWNER', 'MANAGER', 'CHEF'])

class IsOwnerOrChef(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role in ['OWNER', 'CHEF'])
