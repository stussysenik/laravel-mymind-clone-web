#!/usr/bin/env bash
set -euo pipefail

DB_CONFIG="config/database.php"
EXIT=0

# 1. Default must be pgsql (Hetzner)
if ! grep -q "'default' => env('DB_CONNECTION', 'pgsql')" "$DB_CONFIG"; then
  echo "ERROR: config/database.php — default DB must be 'pgsql' (Hetzner)."
  echo "       Expected: 'default' => env('DB_CONNECTION', 'pgsql')"
  EXIT=1
fi

# 2. pgsql connection must come first
FIRST_CONN=$(grep -A3 "'connections' => array_filter(\[" "$DB_CONFIG" | tail -1)
if ! echo "$FIRST_CONN" | grep -q "'pgsql'"; then
  echo "ERROR: config/database.php — 'pgsql' must be the first connection."
  EXIT=1
fi

# 3. Non-pgsql connections must be feature-flagged
check_flagged() {
  local driver=$1
  local flag=$2
  if grep -q "'$driver'" "$DB_CONFIG"; then
    if ! grep -q "env('$flag', false)" "$DB_CONFIG"; then
      echo "ERROR: config/database.php — '$driver' not behind feature flag '$flag'."
      EXIT=1
    fi
  fi
}

check_flagged "sqlite" "DB_FEATURE_SQLITE"
check_flagged "mysql" "DB_FEATURE_MYSQL"
check_flagged "mariadb" "DB_FEATURE_MARIADB"
check_flagged "sqlsrv" "DB_FEATURE_SQLSRV"

# 4. Truth check: pgsql database must have 3000+ cards
TRUTH=$(php artisan tinker --execute="echo App\Models\Card::count();" 2>/dev/null || echo "0")
if [ "$TRUTH" -lt 3000 ] 2>/dev/null; then
  echo "ERROR: pgsql database has $TRUTH cards. Expected >= 3000."
  echo "       Run: php artisan db:seed --class=LargeCardSeeder --force"
  EXIT=1
fi

if [ "$EXIT" -eq 0 ]; then
  echo "OK: pgsql is default (Hetzner). Feature flags enforced. $TRUTH cards in database."
fi

exit $EXIT
