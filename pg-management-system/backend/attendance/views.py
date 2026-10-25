from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from residents.models import Resident
from residents.face_utils import get_face_embedding
import numpy as np
import os
import uuid
from django.core.files.storage import default_storage
from residents.serializers import ResidentSerializer
from .models import Attendance, FaceScanLog
from .serializers import AttendanceSerializer
from core.permissions import IsOwnerOrManager
from core.plan import can_use
from core.exceptions import PaymentRequired
from analytics_app.models import MealAnalyticsLog
from inventory.models import ConsumptionRule
from meals.models import Meal
from django.db import transaction
class AttendanceViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = AttendanceSerializer
    permission_classes = [IsAuthenticated, IsOwnerOrManager]

    def get_queryset(self):
        # prefetch 'images' because ResidentSerializer serialises the reverse
        # relation: without it every row fires its own query (674 rows = 674
        # extra queries, which is what made this endpoint time out).
        queryset = (
            Attendance.objects
            .select_related('resident', 'resident__room', 'resident__room__pg')
            .prefetch_related('resident__images')
            .order_by('-timestamp')
        )
        if self.request.user.role == 'OWNER':
            return queryset.filter(resident__room__pg__owner=self.request.user)
        return queryset.filter(resident__room__pg_id=self.request.user.pg_id)

def cosine_similarity(vec1, vec2):
    v1 = np.array(vec1)
    v2 = np.array(vec2)
    return np.dot(v1, v2) / (np.linalg.norm(v1) * np.linalg.norm(v2))

@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrManager])
def recognize_face(request):
    pg_id = request.data.get('pg_id')
    if request.user.role != 'OWNER':
        pg_id = request.user.pg_id
    elif pg_id:
        from pgs.models import PG
        if not PG.objects.filter(id=pg_id, owner=request.user).exists():
            return Response({"error": "PG not found or access denied"}, status=status.HTTP_403_FORBIDDEN)

    # Biometric scanning is a Premium feature. Checked after the property is
    # resolved so the answer is about the real property, never a guessed id.
    if not can_use(request.user, 'PREMIUM', pg_id):
        raise PaymentRequired()

    image_file = request.FILES.get('image')
    
    if not pg_id or not image_file:
        return Response({'error': 'pg_id and image are required.'}, status=status.HTTP_400_BAD_REQUEST)
    
    # A fresh name per request: the fixed name used to be guessable, so
    # anyone who could reach /media/ could open the face photo during the
    # window before the finally block below removes it.
    path = default_storage.save(f'temp_{uuid.uuid4().hex}.jpg', image_file)
    full_path = default_storage.path(path)

    try:
        embedding, error = get_face_embedding(full_path)
        if error:
            return Response({'error': error}, status=status.HTTP_400_BAD_REQUEST)

        residents = Resident.objects.filter(room__pg_id=pg_id).exclude(face_embedding__isnull=True).select_related('room')
        
        best_match = None
        highest_similarity = -1.0
        threshold = 0.6  

        for resident in residents:
            if not resident.face_embedding:
                continue
            sim = cosine_similarity(embedding, resident.face_embedding)
            if sim > highest_similarity:
                highest_similarity = sim
                best_match = resident

        if best_match and highest_similarity >= threshold:
            return Response({
                'message': 'Match found',
                'similarity': highest_similarity,
                'resident': ResidentSerializer(best_match).data
            }, status=status.HTTP_200_OK)
        else:
            return Response({
                'message': 'Not Found',
                'similarity': highest_similarity
            }, status=status.HTTP_404_NOT_FOUND)
            
    finally:
        if os.path.exists(full_path):
            os.remove(full_path)

@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrManager])
def mark_attendance(request):
    pg_id = request.data.get('pg_id')
    if request.user.role != 'OWNER':
        pg_id = request.user.pg_id
    elif pg_id:
        from pgs.models import PG
        if not PG.objects.filter(id=pg_id, owner=request.user).exists():
            return Response({"error": "PG not found or access denied"}, status=status.HTTP_403_FORBIDDEN)

    # Face attendance is a Premium feature: recognize-face charges for it and
    # the middleware lists this path too — but the middleware lets owners
    # straight past, so without this line an owner on Basic could still mark
    # attendance by face.
    if not can_use(request.user, 'PREMIUM', pg_id):
        raise PaymentRequired()

    image_file = request.FILES.get('image')
    scan_type = request.data.get('scan_type', 'ENTRY')
    meal_type = request.data.get('meal_type', None)
    
    if not pg_id or not image_file:
        return Response({'error': 'pg_id and image are required.'}, status=status.HTTP_400_BAD_REQUEST)
        
    path = default_storage.save(f'temp_{uuid.uuid4().hex}.jpg', image_file)
    full_path = default_storage.path(path)

    try:
        embedding, error = get_face_embedding(full_path)
        if error:
            return Response({'error': error}, status=status.HTTP_400_BAD_REQUEST)

        residents = Resident.objects.filter(room__pg_id=pg_id).exclude(face_embedding__isnull=True).select_related('room')
        
        best_match = None
        highest_similarity = -1.0
        threshold = 0.6

        for resident in residents:
            if not resident.face_embedding:
                continue
            sim = cosine_similarity(embedding, resident.face_embedding)
            if sim > highest_similarity:
                highest_similarity = sim
                best_match = resident

        if best_match and highest_similarity >= threshold:
            attendance = Attendance.objects.create(resident=best_match, scan_type=scan_type)
            
            if meal_type and meal_type.upper() == 'BREAKFAST':
                MealAnalyticsLog.objects.create(resident=best_match, meal_type='BREAKFAST')

            return Response({
                'message': 'Attendance marked successfully',
                'resident': ResidentSerializer(best_match).data,
                'scan_type': scan_type
            }, status=status.HTTP_201_CREATED)
        else:
            return Response({'error': 'Face not recognized in this PG'}, status=status.HTTP_404_NOT_FOUND)
            
    finally:
        if os.path.exists(full_path):
            os.remove(full_path)

@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrManager])
def face_recognition_scan(request):
    pg_id = request.data.get('pg_id')
    if request.user.role != 'OWNER':
        pg_id = request.user.pg_id
    elif pg_id:
        from pgs.models import PG
        if not PG.objects.filter(id=pg_id, owner=request.user).exists():
            return Response({"error": "PG not found or access denied"}, status=status.HTTP_403_FORBIDDEN)

    # Same Premium gate as its two sibling endpoints — this one had no view
    # gate at all and was also missing from the middleware's path list.
    if not can_use(request.user, 'PREMIUM', pg_id):
        raise PaymentRequired()

    image_file = request.FILES.get('image')
    
    if not pg_id or not image_file:
        return Response({'error': 'pg_id and image are required.'}, status=status.HTTP_400_BAD_REQUEST)
    
    path = default_storage.save(f'temp_{uuid.uuid4().hex}.jpg', image_file)
    full_path = default_storage.path(path)

    try:
        embedding, error = get_face_embedding(full_path)
        if error:
            FaceScanLog.objects.create(
                resident=None,
                confidence=0.0,
                attendance_type=None,
                status='UNKNOWN'
            )
            return Response({'status': 'unknown'}, status=status.HTTP_200_OK)

        residents = Resident.objects.filter(room__pg_id=pg_id, status='ACTIVE').exclude(face_embedding__isnull=True).select_related('room')
        
        best_match = None
        highest_similarity = -1.0
        threshold = 0.6

        for resident in residents:
            if not resident.face_embedding:
                continue
            sim = cosine_similarity(embedding, resident.face_embedding)
            if sim > highest_similarity:
                highest_similarity = sim
                best_match = resident

        if best_match and highest_similarity >= threshold:
            latest_attendance = Attendance.objects.filter(resident=best_match).order_by('-timestamp').first()
            if not latest_attendance or latest_attendance.scan_type == 'EXIT':
                attendance_type = 'ENTRY'
            else:
                attendance_type = 'EXIT'

            now = timezone.now()
            five_minutes_ago = now - timezone.timedelta(minutes=5)
            if latest_attendance and latest_attendance.timestamp >= five_minutes_ago:
                FaceScanLog.objects.create(
                    resident=best_match,
                    confidence=highest_similarity,
                    attendance_type=attendance_type,
                    status='DUPLICATE'
                )
                return Response({
                    "resident_id": best_match.id,
                    "name": best_match.name,
                    "confidence": round(highest_similarity, 2),
                    "attendance_type": latest_attendance.scan_type,
                    "message": "Duplicate scan ignored."
                }, status=status.HTTP_200_OK)

            # 1. Log Attendance
            Attendance.objects.create(resident=best_match, scan_type=attendance_type)
            FaceScanLog.objects.create(
                resident=best_match,
                confidence=highest_similarity,
                attendance_type=attendance_type,
                status='SUCCESS'
            )

            # 2. Smart Meal Detection & Inventory Deduction
            local_time = timezone.localtime(now)
            hour = local_time.hour
            minute = local_time.minute
            current_time_float = hour + (minute / 60.0)

            detected_meal_type = None
            if 7.0 <= current_time_float <= 10.5:
                detected_meal_type = 'BREAKFAST'
            elif 12.5 <= current_time_float <= 15.5:
                detected_meal_type = 'LUNCH'
            elif 19.5 <= current_time_float <= 22.5:
                detected_meal_type = 'DINNER'

            meal_logged = False
            if detected_meal_type:
                # Check if already had this meal today
                today = local_time.date()
                already_had = MealAnalyticsLog.objects.filter(
                    resident=best_match, 
                    meal_type=detected_meal_type, 
                    timestamp__date=today
                ).exists()

                if not already_had:
                    with transaction.atomic():
                        MealAnalyticsLog.objects.create(resident=best_match, meal_type=detected_meal_type)
                        meal_logged = True
                        
                        # Inventory Deduction
                        meal_obj = Meal.objects.filter(pg_id=pg_id, time_slot=detected_meal_type).first()
                        if meal_obj:
                            rules = ConsumptionRule.objects.filter(meal=meal_obj).select_related('inventory_item')
                            for rule in rules:
                                item = rule.inventory_item
                                item.current_stock -= rule.quantity_per_person
                                item.save()

            response_data = {
                "resident_id": best_match.id,
                "name": best_match.name,
                "room": best_match.room.room_number if best_match.room else None,
                "confidence": round(highest_similarity, 2),
                "attendance_type": attendance_type,
                "meal_detected": detected_meal_type,
                "meal_logged": meal_logged
            }
            return Response(response_data, status=status.HTTP_200_OK)
        else:
            FaceScanLog.objects.create(
                resident=None,
                confidence=highest_similarity if highest_similarity > 0 else 0.0,
                attendance_type=None,
                status='UNKNOWN'
            )
            return Response({
                "status": "unknown"
            }, status=status.HTTP_200_OK)
            
    finally:
        if os.path.exists(full_path):
            os.remove(full_path)

