from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import AttendanceViewSet, recognize_face, mark_attendance

router = DefaultRouter()
router.register(r'logs', AttendanceViewSet, basename='attendance')

urlpatterns = [
    path('', include(router.urls)),
    path('recognize-face/', recognize_face, name='recognize_face'),
    path('mark-attendance/', mark_attendance, name='mark_attendance'),
]
