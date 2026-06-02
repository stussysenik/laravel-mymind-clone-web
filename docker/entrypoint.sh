#!/bin/bash
set -e

echo "=== BYOA Laravel Entrypoint ==="

if [ -z "$APP_KEY" ] || [ "$APP_KEY" = "base64:K1uRLEw/jICI71qNXFSkMWpjRpqNOkqXznwNQkYzXus=" ]; then
    echo "Generating fresh APP_KEY..."
    php artisan key:generate --force
fi

echo "Running database setup..."
php artisan migrate --force --graceful 2>&1 || echo "Migration had issues (may be already applied)"

echo "Running production adaption..."
php artisan byoa:adapt-production-db --force 2>&1 || echo "DB adaption skipped"

echo "Caching config..."
php artisan config:cache
php artisan route:cache
php artisan view:cache

echo "Starting supervisor..."
exec /usr/bin/supervisord -c /etc/supervisor/supervisord.conf
