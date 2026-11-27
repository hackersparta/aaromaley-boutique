#!/bin/sh
# Runs artisan with a fresh log and prints the first real error, if any.
cd /var/www/html
: > storage/logs/laravel.log
php artisan --version > /tmp/out.txt 2>&1
code=$?
echo "exit code: $code"
cat /tmp/out.txt | head -20
echo "--- log"
grep -m2 -E "ERROR|EMERGENCY|CRITICAL" storage/logs/laravel.log | cut -c1-600
