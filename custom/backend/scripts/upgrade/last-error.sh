#!/bin/sh
# Prints the newest error from whichever Laravel log file was written last.
cd /var/www/html/storage/logs
f=$(ls -t *.log 2>/dev/null | head -1)
echo "log file: $f"
grep -E "\] [a-z]+\.(ERROR|CRITICAL|EMERGENCY)" "$f" | tail -2 | cut -c1-1200
