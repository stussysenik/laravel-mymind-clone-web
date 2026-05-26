#!/bin/bash
set -e

echo "=== Killing existing processes ==="
kill $(lsof -ti :8913) 2>/dev/null || true
kill $(lsof -ti :8912) 2>/dev/null || true
kill $(lsof -ti :8000) 2>/dev/null || true
sleep 2

echo "=== Starting Laravel API (port 8000) ==="
APP_ENV=local nohup php artisan serve > /tmp/laravel-dev.log 2>&1 &
echo "Laravel PID: $!"

echo "=== Starting Redwood API (port 8912) ==="
cd api && nohup node ../node_modules/@redwoodjs/core/dist/bins/rw-serve-api.js --port 8912 > /tmp/api-dev.log 2>&1 &
cd ..
echo "API PID: $!"

echo "=== Starting Web Frontend (port 8913) ==="
cd web && nohup node ../node_modules/@redwoodjs/vite/bins/rw-vite-dev.mjs > /tmp/web-dev.log 2>&1 &
cd ..
echo "Web PID: $!"

sleep 8
echo "=== Status ==="
lsof -i :8913 -P 2>/dev/null | grep LISTEN && echo "  Web: OK" || echo "  Web: FAILED"
lsof -i :8912 -P 2>/dev/null | grep LISTEN && echo "  API: OK" || echo "  API: FAILED"
lsof -i :8000 -P 2>/dev/null | grep LISTEN && echo "  Laravel: OK" || echo "  Laravel: FAILED"
echo "=== Done ==="
