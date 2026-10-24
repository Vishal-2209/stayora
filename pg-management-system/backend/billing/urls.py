from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import SubscriptionViewSet, create_order, verify_payment

router = DefaultRouter()
router.register(r'subscription', SubscriptionViewSet, basename='subscription')

urlpatterns = [
    path('', include(router.urls)),
    # Razorpay Standard Checkout: POST /api/billing/create-order/ | /api/billing/verify-payment/
    path('create-order/', create_order, name='razorpay-create-order'),
    path('verify-payment/', verify_payment, name='razorpay-verify-payment'),
]
