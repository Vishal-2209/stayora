import traceback
def custom_exception_handler(exc, context):
    print("CUSTOM EXCEPTION HANDLER CAUGHT:", exc)
    traceback.print_exc()
    from rest_framework.views import exception_handler
    return exception_handler(exc, context)
