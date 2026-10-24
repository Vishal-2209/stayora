from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient
from accounts.models import User
from billing.models import Subscription
from pgs.models import PG


class AnalyticsReportsTestCase(TestCase):
    """Analytics and exports sit behind the Premium plan.

    The owner in these tests owns a property on Premium, which is the only way
    to reach the endpoints at all: see ``AnalyticsPlanGateTestCase`` for the
    free-account side of the same coin.
    """

    def setUp(self):
        self.client = APIClient()
        self.owner = User.objects.create_user(
            username='owner_test',
            email='owner@test.com',
            password='password123',
            role='OWNER',
        )
        self.pg = PG.objects.create(
            owner=self.owner,
            name='Premium House',
            address='1 Test Lane',
            capacity=50,
        )
        Subscription.objects.create(
            pg=self.pg,
            plan=Subscription.PlanType.PREMIUM,
            status=Subscription.StatusType.ACTIVE,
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


class AnalyticsPlanGateTestCase(TestCase):
    """A free account must not be able to reach the Premium analytics suite."""

    def setUp(self):
        self.client = APIClient()
        self.owner = User.objects.create_user(
            username='free_owner',
            email='free@test.com',
            password='password123',
            role='OWNER',
        )
        self.client.force_authenticate(user=self.owner)
        # Create through the API so this exercises the real "new property
        # starts on the free plan" path in PGViewSet.perform_create.
        res = self.client.post(reverse('pg-list'), {
            'name': 'Free House',
            'address': '2 Test Lane',
            'capacity': 50,
        }, format='json')
        self.assertEqual(res.status_code, 201)
        self.pg_id = res.data['id']

    def test_new_property_starts_on_the_free_plan(self):
        sub = Subscription.objects.filter(pg_id=self.pg_id).first()
        self.assertIsNotNone(sub, 'a new property should be created on the free plan')
        self.assertEqual(sub.plan, Subscription.PlanType.BASIC)
        self.assertEqual(sub.status, Subscription.StatusType.ACTIVE)
        self.assertIsNone(sub.end_date, 'the free plan should not expire')

    def test_reports_are_locked(self):
        for name in ('attendance-report', 'meal-report', 'inventory-report',
                     'resident-report', 'billing-report'):
            with self.subTest(report=name):
                res = self.client.get(reverse(name))
                self.assertEqual(res.status_code, 402)

    def test_exports_are_locked(self):
        res = self.client.get(reverse('export-data'), {'type': 'attendance', 'file_format': 'csv'})
        self.assertEqual(res.status_code, 402)

    def test_meal_prediction_is_locked(self):
        res = self.client.get(reverse('meal-prediction'))
        self.assertEqual(res.status_code, 402)

    def test_dashboard_stats_are_locked(self):
        res = self.client.get(reverse('dashboard-stats'))
        self.assertEqual(res.status_code, 402)

    def test_menus_are_locked(self):
        res = self.client.get('/api/menus/')
        self.assertEqual(res.status_code, 402)

    def test_inventory_is_locked(self):
        res = self.client.get('/api/inventory/items/')
        self.assertEqual(res.status_code, 402)

    def test_face_recognition_is_locked(self):
        res = self.client.post('/api/attendance/recognize-face/', {'pg_id': self.pg_id})
        self.assertEqual(res.status_code, 402)

    def test_free_features_still_work(self):
        # Rooms, residents, properties and attendance logs are Basic.
        for path in ('/api/pgs/', '/api/residents/', '/api/attendance/logs/'):
            with self.subTest(path=path):
                res = self.client.get(path)
                self.assertEqual(res.status_code, 200)

    def test_dashboard_summary_stays_free(self):
        """The home screen must render on Basic.

        ``dashboard-stats`` (the paid view) answers 402 for this same account
        two tests below, which used to leave the app opening on an empty page.
        ``dashboard-summary`` is the replacement for the numbers a free account
        is entitled to, so it has to answer 200 even when everything else in
        this module is locked.
        """
        res = self.client.get(reverse('dashboard-summary'))
        self.assertEqual(res.status_code, 200)
        self.assertIn('properties', res.data)
        self.assertIn('recent', res.data)
        self.assertEqual(res.data['properties'], 1)
        self.assertEqual(res.data['property_stats'][0]['name'], 'Free House')

    def test_dashboard_summary_needs_no_plan(self):
        # Locking the subscription must not take the home screen with it.
        Subscription.objects.filter(pg_id=self.pg_id).update(
            status=Subscription.StatusType.CANCELLED
        )
        res = self.client.get(reverse('dashboard-summary'))
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['properties'], 1)

    def test_upgrading_unlocks_reports(self):
        Subscription.objects.filter(pg_id=self.pg_id).update(
            plan=Subscription.PlanType.PREMIUM
        )
        res = self.client.get(reverse('attendance-report'))
        self.assertEqual(res.status_code, 200)

    def test_cancelling_the_subscription_locks_it_again(self):
        Subscription.objects.filter(pg_id=self.pg_id).update(
            plan=Subscription.PlanType.PREMIUM,
            status=Subscription.StatusType.CANCELLED,
        )
        res = self.client.get(reverse('attendance-report'))
        self.assertEqual(res.status_code, 402)
