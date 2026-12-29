# Bloompath — Deployment Guide

## Recommended Production Topology

- **Frontend:** Vercel (`frontend/` root directory, `npm run build`, output `dist`)
- **Backend + WebSockets + Cron:** Railway or Render persistent Web Service (supports Socket.IO WebSockets & scheduled jobs)
- **Database:** MongoDB Atlas (M0+ with IP allowlist & automated backups enabled)
- **Email:** Resend HTTPS API (recommended on PaaS where SMTP ports may be blocked) or SMTP

## Required Backend Environment Variables

Copy `backend/.env.example` to your hosting provider's secret store and set:
- `NODE_ENV=production`
- `MONGODB_URI` (Atlas SRV connection string)
- `JWT_SECRET` (random 64-char secret)
- `CLIENT_URL` & `CORS_ORIGINS` (your exact frontend domain, comma-separated)
- Optional: `GEMINI_API_KEY` / `OPENAI_API_KEY`, `RESEND_API_KEY`

## Required Frontend Environment Variables

- `VITE_API_URL=https://your-api-domain.com/api`

## Database Migration (Existing GrowthOS Users)

Run once after deploying the upgraded backend:
```bash
node backend/scripts/migrateToBloompath.js
```
The script is idempotent — it backfills `timezone`, `xp`, `level`, `unsubscribeToken`, default `Garden`, and note `plainText` without deleting any existing records.

## Backups & Rollback

1. Enable MongoDB Atlas Continuous Backups or scheduled `mongodump`.
2. Before major updates, snapshot the DB.
3. Because all Bloompath schema additions are backward-compatible, rolling back the application container restores legacy behavior without data loss.
