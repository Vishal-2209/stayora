"""
URL configuration for core project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.0/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static

from attendance.views import face_recognition_scan
from billing.views import create_order, verify_payment
from django.http import HttpResponse

def health_check(request):
    return HttpResponse("OK")
urlpatterns = [
    path('health/', health_check, name='health_check'),
    path('admin/', admin.site.urls),
    path('api/', include('accounts.urls')),
    path('api/', include('pgs.urls')),
    path('api/', include('residents.urls')),
    path('api/', include('meals.urls')),
    path('api/attendance/', include('attendance.urls')),
    path('api/analytics/', include('analytics_app.urls')),
    path('api/inventory/', include('inventory.urls')),
    path('api/billing/', include('billing.urls')),
    path('api/face-recognition/scan/', face_recognition_scan, name='face-recognition-scan'),

    # Razorpay Standard Checkout: canonical paths (same handlers as the
    # billing-prefixed ones above, kept for parity with the integration guide).
    path('api/create-order/', create_order, name='api-create-order'),
    path('api/verify-payment/', verify_payment, name='api-verify-payment'),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
