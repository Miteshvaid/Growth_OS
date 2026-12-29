# Bloompath — Security Audit Report

**Date:** 2026-12-20

## Findings Fixed in This Transformation

| # | Vulnerability (Legacy GrowthOS) | Remediation Implemented |
|---|---|---|
| 1 | Unrestricted `cors()` | Strict origin allowlist (`CORS_ORIGINS` + `CLIENT_URL`) with `credentials: true` |
| 2 | Missing HTTP security headers | Added `helmet()` middleware |
| 3 | Missing rate limiting | Added `express-rate-limit` for global API, auth, AI, and public contact forms |
| 4 | Auth middleware fallthrough when `!req.user` | Rewrote `protect` to reject missing/deleted/revoked users and check `tokenVersion` |
| 5 | Client-only JWT storage (`localStorage`) | Added `HttpOnly`, `SameSite`, `Secure` (prod) session cookies backed by MongoDB `Session` revocation records (Bearer header kept as API fallback) |
| 6 | Unverified `emailVerified = true` | Implemented SHA-256-hashed single-use `VerificationToken` flow for email verify & password reset |
| 7 | Raw AI errors leaked to clients | Replaced with provider-agnostic `aiService.js` with timeouts, retries, Zod validation, quotas, and safe errors |
| 8 | Hardcoded fake report summaries | Removed all hardcoded summaries; reports use real date-bounded `buildPeriodReportSummary` |
| 9 | Unsanitized rich HTML & NoSQL operators | Added server-side `sanitize-html` + recursive `$`/`.` operator stripping |
| 10 | Duplicate reward claims & client XP manipulation | Server-authoritative idempotent `XPLedger` (`unique activityKey`) with anti-farming daily caps |

## Remaining Owner Actions Before Public Launch

1. Rotate any credentials stored in local `backend/.env` if they were ever shared outside your machine (file confirmed excluded in `.gitignore`).
2. Review `frontend/src/pages/public/PublicInfoPages.jsx` Privacy & Terms drafts with legal counsel.
3. Configure HTTPS domains, `RESEND_API_KEY`, and MongoDB Atlas automated backups.
4. Set `NODE_ENV=production` and a fresh 64-character `JWT_SECRET`.
