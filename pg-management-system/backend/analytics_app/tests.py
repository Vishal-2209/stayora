from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient
from accounts.models import User

class AnalyticsReportsTestCase(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.owner = User.objects.create_user(
            username='owner_test',
            email='owner@test.com',
            password='password123',
            role='OWNER',
        )
        self.client.force_authenticate(user=self.owner)

    def test_attendance_report(self):
        res = self.client.get(reverse('attendance-report'))
        self.assertEqual(res.status_code, 200)

    def test_meal_report(self):
        res = self.client.get(reverse('meal-report'))
        self.assertEqual(res.status_code, 200)

    def test_inventory_report(self):
        res = self.client.get(reverse('inventory-report'))
        self.assertEqual(res.status_code, 200)

    def test_resident_report(self):
        res = self.client.get(reverse('resident-report'))
        self.assertEqual(res.status_code, 200)

    def test_billing_report(self):
        res = self.client.get(reverse('billing-report'))
        self.assertEqual(res.status_code, 200)

    def test_export_data_csv(self):
        res = self.client.get(reverse('export-data'), {'type': 'attendance', 'file_format': 'csv'})
        self.assertEqual(res.status_code, 200)

    def test_export_data_excel(self):
        res = self.client.get(reverse('export-data'), {'type': 'attendance', 'file_format': 'excel'})
        self.assertEqual(res.status_code, 200)

    def test_export_data_pdf(self):
        res = self.client.get(reverse('export-data'), {'type': 'attendance', 'file_format': 'pdf'})
        self.assertEqual(res.status_code, 200)
