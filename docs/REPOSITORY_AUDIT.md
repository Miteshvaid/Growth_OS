# Bloompath (GrowthOS 2.0) — Complete Repository Audit

**Date:** 2026-12-20  
**Repository:** `Garden` (GrowthOS → Bloompath transformation)  
**Stack:** MERN (React 19 + Vite 8 + Tailwind CSS + Express 5 + MongoDB/Mongoose 9)

---

## 1. Existing Directory Structure

- **Root:** `package.json` (backend dependencies + nodemon), `vercel.json`, `.gitignore`, `backend/`, `frontend/`
- **Backend (`backend/`):**
  - `server.js` — Express 5 server, Mongoose connection, cron scheduler startup, route mounting
  - `cronScheduler.js` — `node-cron` Daily (9 AM/9 PM IST), Weekly (Sun 9:30 PM IST), Monthly (1st 10 PM IST) reports
  - `emailService.js` — Resend HTTPS API + Nodemailer SMTP (465 SSL / 587 fallback) + jsPDF attachment
  - `middleware/authMiddleware.js` — JWT Bearer verification
  - `models/`: `User.js`, `Task.js`, `Note.js`, `FocusCheckin.js`
  - `controllers/`: `authController.js`, `taskController.js`, `noteController.js`, `focusCheckinController.js`, `analyticsController.js`, `aiController.js`
  - `routes/`: `authRoutes.js`, `taskRoutes.js`, `noteRoutes.js`, `focusCheckinRoutes.js`, `analyticsRoutes.js`, `aiRoutes.js`
- **Frontend (`frontend/`):**
  - `index.html`, `vite.config.js`, `tailwind.config.js`, `postcss.config.js`, `vercel.json`, `.oxlintrc.json`
  - `public/`: `favicon.svg` (Vite default), `icons.svg` (Vite default)
  - `src/assets/`: `hero.png`, `react.svg`, `vite.svg` (unused starter assets)
  - `src/api/`: `axiosConfig.js`, `auth.js`, `notes.js`, `tasks.js`, `focusCheckin.js`, `analytics.js`, `ai.js`
  - `src/context/`: `ThemeContext.jsx` (mounted twice in `main.jsx` and `App.jsx`)
  - `src/components/`: `Navbar.jsx` (30KB), `RichEditor.jsx`, `PomodoroTimer.jsx`, `QuizModal.jsx`, `FloatingCheckin.jsx`, `AnimatedNumber.jsx`, `Toast.jsx`
  - `src/pages/`: `Dashboard.jsx`, `Notes.jsx`, `Tasks.jsx`, `FocusCheckin.jsx`, `Analytics.jsx`, `Profile.jsx`, `Login.jsx`, `Register.jsx`

---

## 2. Classification of Existing Functionality

| Module / File | Classification | Findings & Rationale |
|---|---|---|
| `backend/server.js` | **Upgrade** | Express 5 + Mongoose 9 foundation is good, but uses unrestricted `cors()`, lacks security headers (`helmet`), rate limiting, `/api/health`, graceful shutdown, Socket.IO, and clean error sanitization. |
| `backend/middleware/authMiddleware.js` | **Upgrade** | Missing `return` after `401` and does not check if `!req.user` (deleted user with valid JWT passes through and crashes controllers). Lacks HttpOnly cookie reading and role checks. |
| `backend/models/User.js` | **Upgrade** | Good base; extend with `role`, `timezone`, `onboardingCompleted`, `bio`, `headline`, `portfolioSlug`, `isPortfolioPublic`, `portfolioConfig`, `dailyFocusTargetMinutes`, `weeklyFocusTargetMinutes`, `xp`, `level`, `emailVerification`, `preferences`, `deletedAt`, and indexes. |
| `backend/models/Task.js` | **Upgrade** | Clean base; extend with `subtasks`, `estimatedMinutes`, `actualMinutes`, `tags`, `goalId`, `skillId`, `milestoneId`, `recurrence`, `scheduledStart`, `scheduledEnd`, `completedAt`, `isLocked`, `order`, `history`, and compound indexes. |
| `backend/models/Note.js` | **Upgrade** | Retain Tiptap HTML storage; add server-side HTML sanitization, `folder`, `goalId`, `skillIds`, `resourceUrls`, `isArchived`, `aiSummary`, `aiKeyConcepts`, `aiOutline`, `plainText`, and full-text index. |
| `backend/models/FocusCheckin.js` | **Keep & Upgrade** | Retain backward compatibility; link to `taskId`, `skillId`, `goalId`, `focusSessionId`, `distractions`, `mode`, `clientSessionId` (idempotency). |
| `backend/controllers/authController.js` | **Refactor & Fix** | **Critical bugs:** Hardcoded fake summaries in `updateNotificationEmail` (lines 258-264) and `sendTestReport` (lines 298-304). `updateNotificationEmail` blindly sets `emailVerified = true` without token verification. Missing forgot/reset password, email verification, logout/session revocation, data export, account deletion, and safe error handling. |
| `backend/controllers/aiController.js` | **Replace with Service Layer** | Calls invalid model `gemini-3.6-flash` and leaks raw provider error text to clients. No timeout, retry, prompt-injection delimiter hygiene, quota tracking, or structured validation. Refactor behind `backend/services/aiService.js` supporting configurable providers + deterministic fallbacks. |
| `backend/controllers/analyticsController.js` | **Upgrade** | Streak uses `diffDays === 1` without integer rounding (DST/float risks). Hardcoded `Asia/Kolkata` timezone. `weekly` endpoint ignores date filtering on `allTasks` in `getAnalytics`. Upgrade with accurate timezone-aware date windows, heatmap, Reality Check engine, and Productivity Profile. |
| `backend/cronScheduler.js` | **Refactor** | **Critical bug:** Weekly & Monthly cron jobs query ALL check-ins and ALL tasks instead of the report window! Hardcoded `Asia/Kolkata`. Replace with timezone-aware, date-filtered, idempotent job runner (`EmailJob` collection + retry logic) backed by accurate `analyticsService`. |
| `backend/emailService.js` | **Upgrade** | Rebrand from GrowthOS to Bloompath, use deep forest & warm ivory HTML template, fix Resend sender defaults, add verification/reset/reminder emails, support unsubscribe links, and respect quiet hours. |
| `backend/controllers/taskController.js` | **Upgrade** | Add filtering, search, pagination, bulk actions, recurrence creation, subtask toggle, ActivityEvent emission on completion, and Zod validation. |
| `backend/controllers/noteController.js` | **Upgrade** | Add sanitization, folders, archiving, duplication, search, export, and linked skills/goals. |
| `backend/controllers/focusCheckinController.js` | **Upgrade** | Remove unsafe `resetTodayCheckins` multi-type query hack, respect user timezone, integrate with idempotent `FocusSession` completion and XP rewards. |
| `package.json` (root) | **Refactor** | Contains duplicate password libs (`bcrypt` + `bcryptjs`). Standardize on `bcryptjs` (pure JS, reliable across OSes) and add `zod`, `helmet`, `express-rate-limit`, `cookie-parser`, `socket.io`, `sanitize-html`, `uuid` (or native `crypto`). |
| `frontend/index.html` | **Replace** | Still titled `frontend` with starter Vite icon. Update for Bloompath SEO, Open Graph, PWA manifest, and Plus Jakarta Sans + Inter + JetBrains Mono fonts. |
| `frontend/src/assets/*` & `public/icons.svg` | **Remove** | Starter Vite/React assets (`hero.png`, `react.svg`, `vite.svg`, default `favicon.svg`, `icons.svg`). Replace with custom Bloompath vector brand suite. |
| `frontend/package.json` | **Upgrade** | Contains conflicting `@tailwindcss/vite` v4 and `tailwindcss` v3.4. Standardize cleanly on Tailwind v3.4 + PostCSS (already configured and working) and add `lucide-react`, `@tanstack/react-query`, `zustand`, `zod`, `@xyflow/react`, `socket.io-client`, `dompurify`, `vite-plugin-pwa` (or custom SW + manifest). |
| `frontend/src/main.jsx` & `App.jsx` | **Refactor** | Duplicate `ThemeProvider` wrapper. No route guards (`ProtectedRoute`). No error boundary. No lazy loading / code splitting (single 2.16MB JS chunk). Redirects `/` straight to `/register` instead of a public landing website. |
| `frontend/src/api/axiosConfig.js` | **Upgrade** | Hardcoded legacy Render URL (`growth-os-h7hi.onrender.com`). Support HttpOnly cookies (`withCredentials: true`) with Authorization header fallback for seamless transition, plus 401 refresh/logout handling. |
| `frontend/src/components/Navbar.jsx` | **Replace** | Monolithic 30KB top navbar with GrowthOS branding. Replace with sleek collapsible desktop sidebar (7 primary + secondary nav), mobile bottom/drawer navigation, global search trigger, command palette (`Ctrl+K`/`Cmd+K`), notification bell, and theme switcher. |
| `frontend/src/components/FloatingCheckin.jsx` | **Remove** | Prompt explicitly requests removing standalone floating focus check-in and merging into Focus Space + Today quick actions. |
| `frontend/src/components/PomodoroTimer.jsx` | **Upgrade / Merge** | Uses `setInterval` decrement instead of timestamp-based calculation (breaks on refresh/background tabs). Upgrade to timestamp-persisted timer with Pomodoro + Stopwatch + custom modes + ambient sound synthesizer + Focus Space integration. |
| `frontend/src/components/RichEditor.jsx` | **Keep & Upgrade** | Tiptap + lowlight foundation is great. Rebrand draft keys (`bloompath_draft_`), add Bloompath styling, theme-aware light/dark prose, and safe DOMPurify sanitization. |
| `frontend/src/components/QuizModal.jsx` | **Merge into Learning Studio** | Integrate into connected Assessment view with adaptive difficulty, short-answer support, history, explanations, and server-validated XP + SkillMastery updates. |
| `frontend/src/pages/Dashboard.jsx` | **Replace with Today Dashboard** | Previously contained a splash screen + broken streak calculation from today-only check-ins. Replace with real adaptive Today execution workspace (energy check-in, adaptive plan, top 3 priorities, revisions due, quick task/focus, garden preview, AI coach insight, EOD reflection, Comeback Mode). |
| `frontend/src/pages/Tasks.jsx` | **Upgrade to Planner** | Add List, persistent drag-and-drop Kanban, Calendar (day/week/month), Today/Upcoming, Routines, subtasks, tags, goal/skill links, bulk actions, and smart planning suggestions. |
| `frontend/src/pages/Notes.jsx` | **Merge into Learning Studio** | Combine Notes (Knowledge Hub), AI Note Intelligence (summary, concepts, flashcards, outline, quiz), Flashcard decks & FSRS Spaced Revision, and Adaptive Quiz Engine. |
| `frontend/src/pages/FocusCheckin.jsx` | **Merge into Focus Space** | Merge Pomodoro, Stopwatch, Focus Check-in logging, distraction tracking, ambient sound, history, and Private Live Focus Rooms (Socket.IO). |
| `frontend/src/pages/Analytics.jsx` | **Replace with Growth Insights** | Accurate timezone-aware analytics, GitHub-style Activity Heatmap, Reality Check engine, Productivity Profile, weak topics, and context-aware AI Growth Coach. |
| `frontend/src/pages/Profile.jsx` | **Upgrade** | Add Account settings, sessions management, data export, account deletion, notification preferences, quiet hours, password change, and Public Growth Portfolio builder (`/p/:slug`). |
| `backend/.env` | **Verify & Protect** | Verified excluded by `.gitignore`. Variable names present: `MONGODB_URI`, `JWT_SECRET`, `PORT`, `GEMINI_API_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`. Values are never logged or committed. |

---

## 3. Security Vulnerabilities Identified

1. **Unrestricted CORS** (`app.use(cors())`) allowing any origin in production.
2. **Missing security headers** (`helmet` not installed) and no rate limiting on auth/AI endpoints.
3. **Auth middleware fallthrough bug** (`if (!token)` executes after catch; `!req.user` never rejected).
4. **Hardcoded/unverified `emailVerified = true`** in `updateNotificationEmail`.
5. **JWT stored solely in `localStorage`** (XSS exposure). Moving to `HttpOnly` + `SameSite` cookies (with Bearer fallback for API clients/tests).
6. **Unsanitized HTML rendering** in notes/editor previews.
7. **Raw AI provider errors leaked** to HTTP responses (`error: errorText`, `raw: rawOutput`).
8. **Missing input validation** (no Zod schemas, missing Mongo ObjectId checks).
9. **No ownership enforcement helpers** on linked resources or duplicate-claim protection on quizzes/focus sessions.
10. **Missing password reset, email verification token expiration, and session revocation**.

---

## 4. Safe Migration & Rollback Strategy

- **Backward-compatible MongoDB schema evolution:** All new fields on `User`, `Task`, `Note`, and `FocusCheckin` have safe defaults so existing documents remain 100% readable.
- **No destructive drops:** Legacy fields (`activityType`, `focusRating`, `date`, `currentStreak`, `customActivities`, `notificationEmail`) are preserved.
- **Migration script:** `backend/scripts/migrateToBloompath.js` initializes default `Garden`, `UserPreferences`, `plainText` for existing notes, and `xp`/`level` backfills idempotently.
- **Dual auth transition:** Backend accepts `bp_session` HttpOnly cookie first, then `Authorization: Bearer <token>` header so existing API clients/sessions keep working cleanly.
- **Rollback:** All schema additions are additive; reverting code leaves existing data intact. Backup instructions included in `docs/DEPLOYMENT.md`.
