# GrowthOS Changelog

## v2.0.0 — Complete Product Transformation (2026-12-24)

### Phase 0 — Recovery & Stabilization
- Safely archived all 25 OneDrive `*-FRIDAY.*` conflict files into `archive/friday-conflicts/` without deleting user data.
- Reconciled root `package.json` (added `helmet`, `cookie-parser`, `express-rate-limit`, `zod`, `sanitize-html`; removed duplicate `bcrypt`; added `start`, `dev`, `test`, `migrate` scripts).
- Reconciled `frontend/package.json` (removed conflicting `@tailwindcss/vite` v4 package and unused deferred `socket.io-client` / `@xyflow/react`).
- Fixed `backend/middleware/authMiddleware.js` (added missing null-user check, `optionalAuth`, `requireAdmin`, `tokenVersion` & `Session` revocation checks).
- Fixed `backend/emailService.js` HTML entity escaping and removed hardcoded fake report summaries.
- Fixed `backend/cronScheduler.js` UTC date mismatch, missing period date filters, and missing opt-in check.

### Phase 1–5 — Connected Learning Platform
- Standardized branding on **GrowthOS — Learn. Focus. Grow.** with stylized `G` + green leaf logo and Linear-inspired dark theme (`#0D1117`, `#161B22`, `#1C2333`, `#30363D`, `#818CF8`, `#34D399`) + light theme.
- Rebuilt collapsible sidebar `AppShell` with breadcrumbs, Ctrl+K global search command palette, Quick Add menu, notification badge, theme switcher, and mobile drawer/bottom nav.
- Added backward-compatible MongoDB models: `Subject`, `Topic`, `Resource`, `FocusSession`, `Exam`, `ExamPlan`, and extended `User`, `Note`, `Task`, `FlashcardDeck`, `Flashcard`, `Quiz`, `QuizAttempt`, `ActivityEvent`, `Goal`, `Roadmap`.
- Added idempotent non-destructive migration script `backend/scripts/migrateLegacyGrowthOS.js`.
- Implemented all core modules: Landing Page, Auth & Onboarding, Dashboard, Study Planner (Kanban/Calendar/List), Focus Studio (timestamp-reliable Pomodoro/Stopwatch/Manual Log), Knowledge Garden (Subjects/Topics/Notes/Resources/Learning Journey/SVG Garden), Growth AI (consent-gated Summarize/Explain/Improve/Concepts/Flashcards/Quiz/Roadmap), Revision Hub (FSRS + Quizzes), Exam Center (rule-based Smart Study Plan), Analytics (4 tabs + 90-day heatmap + breaks excluded), Settings (export + permanent deletion), Notifications, and Feedback.

### Verification Notes
- See final implementation summary for exact test and build output.
- Deferred features: Live Focus Rooms, Socket.IO collaboration, React Flow skill tree, voice commands, 3D garden, offline-first sync.
