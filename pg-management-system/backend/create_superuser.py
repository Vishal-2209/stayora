import os
import sys
import getpass
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from django.contrib.auth import get_user_model

User = get_user_model()

username = os.environ.get('DJANGO_SUPERUSER_USERNAME', input('Username: '))
email = os.environ.get('DJANGO_SUPERUSER_EMAIL', input('Email: '))
password = os.environ.get('DJANGO_SUPERUSER_PASSWORD', getpass.getpass('Password: '))

try:
    if not User.objects.filter(username=username).exists():
        u = User.objects.create_superuser(username, email, password)
        u.role = 'OWNER'
        u.save()
        print('Superuser created successfully.')
    else:
        print(f'Superuser {username} already exists.')
except Exception as e:
    print('Error:', e)
    sys.exit(1)
