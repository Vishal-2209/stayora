"""Send phone-OTP codes through apitxt.com.

apitxt exposes a send endpoint only: there is no verify endpoint, so the code
must be checked server-side (see accounts.views.SignupVerifyView). Only the
hashed code is persisted; the plaintext lives in this request and the SMS.
"""

import logging

import requests
from django.conf import settings

logger = logging.getLogger(__name__)

SEND_OTP_URL = 'https://apitxt.com/api/sendOTP'
TIMEOUT_SECONDS = 15


def normalize_phone(raw):
    """Reduce a user-supplied number to digits, tolerating +, spaces and dashes.

    Indian numbers arrive in three common shapes: "98765 43210", "+919876543210"
    and "09876543210" , and all three should end up as the same 10-digit value so
    a resend cannot be sent to a subtly different string than the original.
    """
    if not raw:
        return ''
    digits = ''.join(ch for ch in str(raw) if ch.isdigit())
    if len(digits) == 12 and digits.startswith('91'):
        digits = digits[2:]
    elif len(digits) == 11 and digits.startswith('0'):
        digits = digits[1:]
    return digits


def is_valid_phone(phone):
    """10 digits, starting 6-9: the Indian mobile numbering plan."""
    return len(phone) == 10 and phone[0] in '6789'


def send_otp(phone, code):
    """POST the code to apitxt. Returns (ok, detail).

    Never raises: a provider outage must degrade to a clean 503 for the user
    rather than a 500 with a traceback.
    """
    api_key = settings.SMS_API_KEY
    if not api_key:
        logger.error('SMS_API_KEY is not configured: cannot send OTP to %s', phone)
        return False, 'SMS service is not configured.'

    # apitxt expects the key as `authkey` (not `apikey`) and the number in
    # E.164 form: "91" followed by the 10-digit Indian mobile.
    payload = {
        'authkey': api_key,
        'mobile': '91' + phone,
        'otp': code,
    }
    try:
        resp = requests.post(SEND_OTP_URL, data=payload, timeout=TIMEOUT_SECONDS)
    except requests.RequestException as exc:
        logger.exception('apitxt request failed for %s: %s', phone, exc)
        return False, 'Could not reach the SMS provider. Try again.'

    try:
        body = resp.json()
    except ValueError:
        body = {}

    # apitxt answers
    # {"status":"success","message":"...","data":{"request_id":"SMS-OTP-..."}}
    # on the happy path.
    status = str(body.get('status', '')).lower()
    if resp.ok and status == 'success':
        return True, 'OTP sent successfully'

    logger.error('apitxt rejected OTP for %s: HTTP %s %s', phone, resp.status_code, body)
    return False, 'Could not send OTP. Please try again.'
