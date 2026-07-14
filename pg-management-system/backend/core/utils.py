import logging
from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)


def custom_exception_handler(exc, context):
    logger.error('API Exception: %s in %s', exc, context.get('view', 'unknown'), exc_info=True)
    response = exception_handler(exc, context)
    if response is not None and response.status_code >= 500:
        logger.critical('Server error: %s', exc, exc_info=True)
    return response
