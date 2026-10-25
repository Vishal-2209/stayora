#!/bin/bash
set -e

# Runs as root: migrations and collectstatic may need to touch root-owned
# paths, and the volume mounts below may predate the unprivileged user.

# Run migrations
echo "Running database migrations..."
python manage.py migrate --noinput

# Collect static files
echo "Collecting static files..."
python manage.py collectstatic --noinput

# Volumes mounted from an older deployment can still be root-owned; fix the
# mount points themselves (not every file — existing uploads were written by
# appuser already and a full walk would slow every boot).
chown appuser:appuser /app/media /app/staticfiles 2>/dev/null || true

# Start the gunicorn server as the unprivileged user: an upload-handling
# bug should not hand an attacker uid 0 inside the container.
echo "Starting Gunicorn server..."
exec gosu appuser gunicorn core.wsgi:application --bind 0.0.0.0:8000 --workers 3 --timeout 120
