from django.http import JsonResponse
from rest_framework_simplejwt.authentication import JWTAuthentication

class SubscriptionFeatureMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        # We only check API requests
        if request.path.startswith('/api/'):
            # Allow auth and billing endpoints to bypass subscription checks
            if (request.path.startswith('/api/login/') or 
                request.path.startswith('/api/logout/') or 
                request.path.startswith('/api/refresh/') or 
                request.path.startswith('/api/billing/')):
                return self.get_response(request)

            user = None
            try:
                auth = JWTAuthentication()
                authenticated = auth.authenticate(request)
                if authenticated:
                    user = authenticated[0]
            except Exception:
                pass

            if user and not user.is_anonymous:
                # Owners bypass subscription checks entirely
                if user.role != 'OWNER':
                    pg = user.pg
                    if not pg:
                        # If the user is not associated with a PG, let the view permission classes handle it
                        return self.get_response(request)

                    # Determine active plan
                    plan = 'BASIC'
                    try:
                        sub = pg.subscription
                        if sub.is_active:
                            plan = sub.plan
                    except Exception:
                        pass

                    path = request.path

                    # 1. PREMIUM restrictions
                    is_premium_path = (
                        # The home dashboard summary is deliberately free —
                        # a Basic account must still open to numbers, not an
                        # empty page (analytics_app.views explains this).
                        # Without the carve-out this prefix locked staff out
                        # of the one screen that is supposed to work unpaid.
                        (path.startswith('/api/analytics/')
                         and not path.startswith('/api/analytics/summary/')) or
                        path.startswith('/api/attendance/recognize-face/') or
                        path.startswith('/api/attendance/mark-attendance/') or
                        path.startswith('/api/face-recognition/scan/') or
                        path.startswith('/api/meal-attendance/report/')
                    )

                    # 2. STANDARD restrictions (Menu management & Inventory calculation)
                    is_standard_path = (
                        path.startswith('/api/menus/') or
                        path.startswith('/api/inventory/')
                    )

                    if is_premium_path and plan != 'PREMIUM':
                        return JsonResponse({
                            'detail': 'Premium subscription plan is required to access this feature.',
                            'error': 'Premium subscription plan is required to access this feature.'
                        }, status=403)

                    if is_standard_path and plan not in ['STANDARD', 'PREMIUM']:
                        return JsonResponse({
                            'detail': 'Standard or Premium subscription plan is required to access this feature.',
                            'error': 'Standard or Premium subscription plan is required to access this feature.'
                        }, status=403)

        return self.get_response(request)
