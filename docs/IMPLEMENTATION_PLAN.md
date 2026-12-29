# Bloompath — Implementation Plan

Execution progresses through 6 verified phases with backward-compatible database evolution and incremental testing.

| Phase | Scope | Key Deliverables |
|---|---|---|
| **Phase 1: Foundation** | Audit, security hardening, DB schema upgrades, auth upgrades, Bloompath branding, design system, responsive app shell | Docs, `helmet`/CORS/rate-limit/Zod, `Session` & `VerificationToken` auth flows, safe `emailService`, Bloompath SVG logo suite, design tokens, `AppShell` sidebar + mobile nav + command palette |
| **Phase 2: Connected Growth System** | Onboarding, Goals, Roadmaps, Skill Tree, Activity Events, Skill Mastery, Adaptive Planner, Comeback Mode | Multi-step onboarding with templates, Goals & Roadmap CRUD + AI/manual generation, React Flow Skill Tree with cycle prevention, `ActivityEvent` loop, `Today` dashboard |
| **Phase 3: Learning Intelligence** | Learning Studio (Knowledge Hub + AI Note Intelligence + Flashcards + FSRS + Adaptive Quiz) & AI Coach | Tiptap upgraded editor with folders/tags/archive/export/import, AI summaries/concepts/flashcards/outlines, FSRS revision engine, MCQ/short-answer quizzes with idempotent XP |
| **Phase 4: Signature Experience** | Interactive Growth Garden, XP Ledger, Achievements, Heatmap, Reality Check, Growth Insights, Weekly Reports | SVG botanical garden with pan/zoom/species/decorations/themes/snapshots, idempotent XP engine, achievement unlocks, accurate timezone-aware analytics & email reports |
| **Phase 5: Complete Platform** | Planner views (List/Kanban/Calendar/Routines), Private Live Focus Rooms, Notifications, Public Portfolio, PWA & Offline Notes, Feedback & Admin | Socket.IO live rooms, persistent timestamp Pomodoro/Stopwatch + ambient sound, `/p/:slug` public portfolio, service worker + offline sync queue, RBAC admin dashboard |
| **Phase 6: Production Launch** | Public landing website, interactive demo, legal/contact pages, tests, Docker, CI/CD, OpenAPI, deployment docs | Full landing site, standalone interactive demo, Vitest + Supertest suite, Dockerfile, GitHub Actions workflow, `.env.example`, OpenAPI spec, `DEPLOYMENT.md`, `SECURITY_AUDIT.md`, updated `README.md` |
