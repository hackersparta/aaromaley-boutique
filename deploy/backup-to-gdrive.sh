#!/bin/bash
# Aaromaley Boutique → Google Drive, nightly at 02:30 IST (after the 02:00 database dump).
# Copies to the Drive folder "Aaromaley Backups":
#   database/  the nightly MySQL dumps (kept 30 days)
#   photos/    product and CMS images (mirrored; files deleted in the shop are kept 30 days in photos-deleted/)
#   code/      storefront + Aaromaley package source (kept 30 days) — this code exists only on this server
# Uses the official rclone Docker image; Google access is limited to files rclone creates (drive.file scope).
# Settings: /opt/aaromaley/rclone/rclone.conf (root-only). Log: /var/log/aaromaley-gdrive.log
#   Run by hand: bash /opt/aaromaley/deploy/backup-to-gdrive.sh
set -uo pipefail
DEST="gdrive:Aaromaley Backups"
DAY=$(TZ=Asia/Kolkata date +%Y-%m-%d)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

rc() {
  docker run --rm \
    -v /opt/aaromaley/rclone:/config/rclone \
    -v aaromaley_backend:/data:ro \
    -v "$TMP":/tmpx:ro \
    rclone/rclone:1.68.2 "$@" --stats-one-line -q
}

fail=()
echo "== $(date -u +%FT%TZ) start"

# 1. database dumps (new files only), then drop copies older than 30 days
rc copy /data/storage/backups "$DEST/database" --include "*.sql.gz" || fail+=("database")
rc delete "$DEST/database" --min-age 30d || true

# 2. product photos: mirror, keeping anything removed from the shop for 30 days
rc sync /data/storage/app/public "$DEST/photos" --backup-dir "$DEST/photos-deleted/$DAY" || fail+=("photos")
rc delete "$DEST/photos-deleted" --min-age 30d --rmdirs || true

# 3. source code (small): storefront + custom Bagisto package + deploy files (no secrets)
tar czf "$TMP/aaromaley-code-$DAY.tgz" -C /opt/aaromaley \
  --exclude=node_modules --exclude=.next --exclude='*.bak-*' --exclude='.env*' \
  storefront custom/backend/packages deploy 2>/dev/null || fail+=("code-archive")
rc copy /tmpx "$DEST/code" || fail+=("code-upload")
rc delete "$DEST/code" --min-age 30d || true

if [ ${#fail[@]} -gt 0 ]; then
  msg="Google Drive backup failed for: ${fail[*]}. See /var/log/aaromaley-gdrive.log on the server."
  echo "!! $msg"
  docker exec aaromaley-app-1 php artisan tinker --execute="app(\Aaromaley\Core\Support\Notifier::class)->alert('gdrive-backup-failed', \Aaromaley\Core\Support\Notifier::CRITICAL, 'Google Drive backup failed', '$msg');" >/dev/null 2>&1
  exit 1
fi
echo "== $(date -u +%FT%TZ) done"
