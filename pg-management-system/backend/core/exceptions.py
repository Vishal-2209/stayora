"""Shared API exceptions.

402 is the right answer for a plan gate: the request was understood and the
user is simply not entitled to it, which is distinct from 401 (who are you?),
403 (you are you, but not allowed here) and 404 (nothing to see). The frontend
keys its upgrade prompt off this status code.
"""

from rest_framework.exceptions import APIException


class PaymentRequired(APIException):
    status_code = 402
    default_detail = 'This feature is part of a paid plan. Upgrade from Billing to unlock it.'
    default_code = 'payment_required'
