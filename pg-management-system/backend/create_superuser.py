import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from django.contrib.auth import get_user_model

User = get_user_model()
try:
    if not User.objects.filter(username='admin').exists():
        u = User.objects.create_superuser('admin', 'admin@example.com', 'admin123')
        u.role = 'OWNER'
        u.save()
        print('Superuser created successfully.')
    else:
        print('Superuser admin already exists.')
except Exception as e:
    print('Error:', e)
