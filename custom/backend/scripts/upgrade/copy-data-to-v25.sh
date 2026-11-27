#!/bin/sh
# Copies uploads and hand-installed API config from the 2.4 code volume (/old) into the 2.5 one (/new).
#   docker run --rm -v aaromaley_backend:/old:ro -v aaromaley_backend_v25:/new -v <this dir>:/s alpine sh /s/copy-data-to-v25.sh
set -e
cp -a /old/storage/app/. /new/storage/app/
for f in api-platform-vendor.php graphql-auth.php storefront.php api-platform.php; do
  if [ -f "/new/config/$f" ]; then echo "2.5 already ships config/$f (kept)";
  elif [ -f "/old/config/$f" ]; then cp "/old/config/$f" "/new/config/$f"; echo "copied config/$f from 2.4";
  fi
done
du -sh /new/storage/app/public
ls /new/storage/app/public
chown -R 33:33 /new/storage /new/bootstrap/cache
echo done
