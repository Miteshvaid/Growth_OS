# Bloompath — System Architecture

**Pattern:** Modular Monolith (Express 5 + MongoDB/Mongoose + Socket.IO + React 19 SPA)

---

## 1. High-Level Diagram

```mermaid
flowchart TD
  Client["React 19 + Vite PWA (TanStack Query, Zustand, React Flow, Recharts, SVG Garden)"]
  API["Express 5 REST API + Security Middleware (Helmet, CORS, Rate Limit, Zod)"]
  WS["Socket.IO Server (Authenticated Live Focus Rooms)"]
  Engines["Central Growth Intelligence Engines"]
  AI["Provider-Agnostic AI Service Layer (Gemini / OpenAI-compatible / Fallback)"]
  DB["MongoDB (Mongoose Models + Unique Indexes)"]
  Jobs["Timezone-Aware Job Runner (EmailJobs + Notifications + Weekly Reports)"]

  Client -->|"HTTPS JSON + HttpOnly Cookie"| API
  Client <-->|"WSS JWT/Cookie Auth"| WS
  API --> Engines
  WS --> Engines
  Engines --> AI
  Engines --> DB
  API --> DB
  WS --> DB
  Jobs --> DB
  Jobs -->|"Resend HTTPS / SMTP"| Email["Transactional Email"]
```

## 2. Central Growth Intelligence Engines (`backend/services/`)

1. **`roadmapEngine.js`** — Validates structured roadmaps with Zod, detects dependency cycles via DFS, generates deterministic templates when AI is unavailable.
2. **`adaptivePlanningEngine.js`** — Builds realistic daily schedules from available minutes, energy level, deadlines, priorities, skill dependencies, due revisions, and historical focus duration; supports Comeback Mode.
3. **`skillMasteryEngine.js`** — Evidence-weighted mastery estimate from quiz accuracy, difficulty, FSRS recall, recency decay, and completed milestones. Clearly distinguishes insufficient-data states from proficient/mastered.
4. **`revisionEngine.js`** — FSRS-inspired spaced repetition algorithm (`Again`, `Hard`, `Good`, `Easy`) tracking stability, difficulty, elapsed/scheduled days, reps, lapses, and retrievability.
5. **`rewardEngine.js`** — Server-authoritative, idempotent XP Ledger (`unique activityKey`), daily anti-farming caps, growth level curve, achievement unlocking, and garden plant progression.
6. **`recoveryEngine.js`** — Detects inactivity gaps, selects high-leverage overdue tasks, builds gentle recovery plans without guilt or garden death.
7. **`insightEngine.js`** — Timezone-aware analytics aggregation, GitHub-style heatmap, Reality Check (planned vs actual), Productivity Profile, weak topics, and accurate date-bounded weekly/monthly summaries.
8. **`aiService.js` & `coachEngine.js`** — Multi-provider LLM adapter with timeouts, retries, Zod output validation, prompt-injection boundaries, per-user usage tracking (`AIUsage`), quotas, caching, and safe deterministic fallbacks.

## 3. Activity Event Loop

Every meaningful action emits `recordActivityEvent({ userId, type, entityType, entityId, uniqueKey, payload })`, which writes an idempotent `ActivityEvent` and triggers mastery recalculation, XP/garden updates, achievement checks, and notification triggers cleanly.

## 4. Security & Auth Architecture

- Passwords hashed with `bcryptjs` (cost 10).
- Sessions stored in MongoDB `Session` collection (hashed token ID, expiry, user-agent, revokedAt).
- Signed JWT delivered via `HttpOnly`, `SameSite=Lax` (or `None; Secure` in cross-origin HTTPS prod) cookie `bp_session`, plus Bearer header support.
- Single-use SHA-256-hashed `VerificationToken` documents for email verification and password reset.
- Strict CORS allowlist (`CLIENT_URL`, `CORS_ORIGINS`), `helmet()`, `express-rate-limit`, Zod request validation, HTML sanitization (`sanitize-html` / `DOMPurify`), NoSQL key sanitization, and strict `userId` ownership scoping on all queries.
- WebSocket authentication verifies cookie or token on handshake and validates room membership & host privileges on every event.

## 5. Folder Structure

- `backend/config/` — Env validation, constants, DB config
- `backend/middleware/` — Auth, RBAC, rate limits, validation, error handler, sanitize
- `backend/models/` — 26 focused Mongoose schemas (extending existing 4 models backward-compatibly)
- `backend/services/` — 8 Growth Intelligence engines + `activityEventService`, `emailService`, `jobScheduler`, `fileImportService`
- `backend/controllers/` & `backend/routes/` — Clean modular REST endpoints under `/api/*`
- `backend/socket/` — Real-time live focus rooms (`focusRooms.js`)
- `backend/scripts/` — Safe migration script (`migrateToBloompath.js`)
- `backend/tests/` — Vitest unit & Supertest integration suites
- `frontend/src/features/` — Public site, Auth, Onboarding, Today, Journey, Planner, Studio, Focus, Garden, Insights, Profile/Portfolio, Admin
- `frontend/src/components/` — Reusable design-system primitives, Brand logo suite, CommandPalette, AppShell, ErrorBoundary
- `frontend/src/lib/` — API client, offline note queue, query client, utilities, validation schemas
