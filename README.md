# Aaromaley Boutique

Code for **https://aaromaleyboutique.com**.
- **Bagisto** (open-source Laravel e-commerce) is the shop's back office: admin, orders and stock.
- A **Next.js** storefront is what customers see.
- Everything runs in Docker on the VPS, under `/opt/aaromaley`.

This repo holds **only our own code**. Bagisto itself comes from its official release, and our changes live in a separate package, so Bagisto can be upgraded without losing them.

> **No passwords or keys are ever committed.**
> - Real settings live on the server only: `custom/backend/.env.production` and `deploy/.env.compose`.
> - `*.env.example` lists the setting names, without their values.

## What's where

| Folder | What it is |
|--------|-----------|
| `storefront/` | Customer website (Next.js 15). Screens are in `src/components/aaromaley/`; the server routes for bag, checkout and account are in `src/app/api/`. |
| `custom/backend/packages/Aaromaley/Core/src/` | Our Bagisto package. It covers: COD rules and the ₹40 fee, the Razorpay bridge, Shiprocket, Instagram reels, social-proof endpoints, alerts, daily report and backups. |
| `custom/backend/database/` | Seeders for the catalogue and store setup. |
| `custom/backend/scripts/` | One-off admin and maintenance scripts. |
| `docker/` | PHP image and the internal nginx config. |
| `deploy/` | Production compose file, host nginx site, Google Drive backup script, install and update scripts. |
| `logo-work/` | Scripts that made the transparent logo files. |
| `docs/TASKS.md` | The task and phase list: what's done and what's parked. |

## Everyday operations (on the server)

```bash
cd /opt/aaromaley
dc() { docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env.compose "$@"; }
```

### Storefront change
1. Type-check and lint first. A lint error fails the build.
   ```bash
   docker run --rm -v $PWD/storefront/src:/app/src:ro -v $PWD/storefront/next.config.ts:/app/next.config.ts:ro aaromaley/storefront:latest sh -c "pnpm exec tsc --noEmit -p . && pnpm exec next lint"
   ```
2. Rebuild. This takes the site offline for about 1–2 minutes.
   ```bash
   dc build storefront && dc up -d --no-deps --force-recreate storefront
   ```

### Backend package change
```bash
docker exec aaromaley-app-1 php artisan migrate --force
docker exec aaromaley-app-1 php artisan optimize
dc restart queue scheduler
```

### Saving changes to GitHub
```bash
git add -A && git commit -m "what changed" && git push
```
`.gitignore` only lets our code in. Check `git status` before committing.

## Scheduled jobs (Laravel scheduler container)
- Health check: every 5 minutes.
- Business check: every 15 minutes.
- Courier sync: every 30 minutes.
- Instagram reels: every 4 hours. The token check runs daily at 10:00 IST.
- Daily report: 09:00 IST.
- Local backup: 02:00 IST.
- Google Drive backup: host cron at 02:30 IST.
