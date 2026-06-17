import pytest
from unittest.mock import patch
from rest_framework import status
from django.utils import timezone
from django.core.files.uploadedfile import SimpleUploadedFile
from pgs.models import Room
from residents.models import Resident
from attendance.models import Attendance, FaceScanLog

@pytest.fixture
def test_resident(db, test_pg):
    room = Room.objects.create(pg=test_pg, room_number="101-TEST", floor=1, capacity=2)
    res = Resident.objects.create(
        room=room,
        name="Rahul Test",
        phone="1234567890",
        joining_date=timezone.now().date(),
        face_embedding=[1.0, 0.0] * 256,
        status="ACTIVE"
    )
    return res

@pytest.mark.django_db
def test_face_recognition_scan_workflow(api_client, auth_headers, test_pg, test_resident):
    """
    Test the complete face recognition scan workflow:
    1. Known Resident entry.
    2. Duplicate scan prevention.
    3. Known Resident exit (after backdating entry).
    4. Unknown face.
    """
    manager_headers = auth_headers('manager')
    dummy_image = SimpleUploadedFile("face.jpg", b"file_content", content_type="image/jpeg")

    # Clean up previous records for the test run
    Attendance.objects.all().delete()
    FaceScanLog.objects.all().delete()

    resident_embedding = [1.0, 0.0] * 256
    unknown_embedding = [0.0, 1.0] * 256

    # 1. Test Known Resident Entry
    with patch('attendance.views.get_face_embedding', return_value=(resident_embedding, None)):
        response = api_client.post(
            "/api/face-recognition/scan/",
            {"pg_id": test_pg.id, "image": dummy_image},
            **manager_headers
        )
        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["name"] == "Rahul Test"
        assert data["attendance_type"] == "ENTRY"

        # Assert DB logs
        assert Attendance.objects.filter(resident=test_resident, scan_type="ENTRY").exists()
        assert FaceScanLog.objects.filter(resident=test_resident, status="SUCCESS", attendance_type="ENTRY").exists()

    # 2. Test Duplicate Scan (Within 5 minutes)
    with patch('attendance.views.get_face_embedding', return_value=(resident_embedding, None)):
        dummy_image.seek(0)
        response = api_client.post(
            "/api/face-recognition/scan/",
            {"pg_id": test_pg.id, "image": dummy_image},
            **manager_headers
        )
        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["resident_id"] == test_resident.id
        assert Attendance.objects.filter(resident=test_resident).count() == 1
        assert FaceScanLog.objects.filter(resident=test_resident, status="DUPLICATE").exists()

    # 3. Test Known Resident Exit (After backdating first entry)
    att = Attendance.objects.filter(resident=test_resident).first()
    att.timestamp = timezone.now() - timezone.timedelta(minutes=6)
    att.save()

    with patch('attendance.views.get_face_embedding', return_value=(resident_embedding, None)):
        dummy_image.seek(0)
        response = api_client.post(
            "/api/face-recognition/scan/",
            {"pg_id": test_pg.id, "image": dummy_image},
            **manager_headers
        )
        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["attendance_type"] == "EXIT"
        assert Attendance.objects.filter(resident=test_resident, scan_type="EXIT").exists()
        assert FaceScanLog.objects.filter(resident=test_resident, status="SUCCESS", attendance_type="EXIT").exists()

    # 4. Test Unknown Face
    with patch('attendance.views.get_face_embedding', return_value=(unknown_embedding, None)):
        dummy_image.seek(0)
        response = api_client.post(
            "/api/face-recognition/scan/",
            {"pg_id": test_pg.id, "image": dummy_image},
            **manager_headers
        )
        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["status"] == "unknown"
        assert Attendance.objects.filter(resident=test_resident).count() == 2 # Remains 2
        assert FaceScanLog.objects.filter(resident=None, status="UNKNOWN").exists()


@pytest.mark.django_db
def test_attendance_logs_permissions(api_client, auth_headers):
    """
    Test permissions for the /api/attendance/logs/ endpoint:
    - OWNER: Allowed (200 OK)
    - MANAGER: Allowed (200 OK)
    - CHEF: Blocked (403 Forbidden)
    """
    # OWNER
    response = api_client.get("/api/attendance/logs/", **auth_headers('owner'))
    assert response.status_code == status.HTTP_200_OK

    # MANAGER
    response = api_client.get("/api/attendance/logs/", **auth_headers('manager'))
    assert response.status_code == status.HTTP_200_OK

    # CHEF
    response = api_client.get("/api/attendance/logs/", **auth_headers('chef'))
    assert response.status_code == status.HTTP_403_FORBIDDEN
