# GrowthOS — Learn. Focus. Grow.

Your AI-powered personal learning workspace for planning studies, staying focused, organizing knowledge, revising smarter, preparing for exams, and tracking academic growth.

---

## Core Modules

1. **Public Landing Page (`/`)** — Product overview, workflow, FAQ, and auth-aware redirect to Dashboard.
2. **Authentication & Onboarding (`/login`, `/register`, `/onboarding`)** — HttpOnly cookie sessions + Bearer fallback, session revocation, email verification, forgot/reset password, and 4-step student onboarding.
3. **Dashboard (`/dashboard`)** — Daily overview, study goal progress, Today's Plan with direct Focus launch, Continue Learning, upcoming exams, revision count, weekly chart, quick actions, and activity feed.
4. **Study Planner (`/planner`)** — Drag-and-drop Kanban board, Monthly Calendar view (tasks, exams, due revisions), filterable List view, subtasks, recurrence, archive, and overdue rescheduling.
5. **Focus Studio (`/focus`)** — Timestamp-persisted Pomodoro and Stopwatch timers (reliable across refreshes and background tabs), ambient Web Audio soundscapes, distraction counter, fullscreen mode, manual offline activity logging, and post-session reflection.
6. **Knowledge Garden (`/garden`)** — Connected hierarchy (`Subject → Topic → Notes, Resources, Tasks, Flashcards, Quizzes, FocusSessions`), rich-text TipTap editor (headings, lists, code blocks, checklists, math formulas, autosave with version-conflict guard, Trash/Restore, Markdown & PDF export), Learning Journey goals/roadmaps, lightweight SVG Garden growth stages (`Seed → Sprout → Plant → Growing → Tree`), and optional **Growth AI** assistant.
7. **Revision Hub (`/revision`)** — Flashcard decks, interactive active-recall queue with keyboard shortcuts (`Space`, `1–4`), FSRS spaced-repetition scheduling, and topic quizzes.
8. **Exam Center (`/exams`)** — Exam CRUD, countdowns, syllabus completion checklists, and a rule-based Smart Study Plan generator (reserves revision days, prioritizes hard/important topics, warns on overload, never overwrites manual tasks).
9. **Analytics (`/analytics`)** — 4 tabs (**Overview**, **Focus**, **Learning**, **Activity History**), 90-day consistency heatmap, breaks excluded from focused time, subject distribution, hour-of-day chart, and PDF report export.
10. **Settings, Notifications & Feedback (`/settings`, `/notifications`, `/feedback`)** — Profile, study/timer defaults, timezone, theme, Growth AI consent, password change, active sessions, real JSON data export, and confirmed permanent account deletion.

---

## Tech Stack

- **Frontend:** React 19, Vite 8, Tailwind CSS 3.4, React Router 7, TanStack Query, Zustand, Lucide Icons, TipTap + lowlight, Recharts, jsPDF, Sonner
- **Backend:** Node.js, Express 5, MongoDB / Mongoose 9, Helmet, `express-rate-limit`, `cookie-parser`, Zod, `sanitize-html`, `bcryptjs`, `node-cron`, Nodemailer / Resend HTTPS API, jsPDF
- **Testing:** Node built-in test runner (`node --test`)

---

## Architecture

```text
React SPA (GrowthOS) ──[HTTPS + HttpOnly Cookie]──▶ Express 5 Modular Monolith ──▶ MongoDB
                                                           ├── /api/auth
                                                           ├── /api/knowledge (subjects, topics, resources, garden)
                                                           ├── /api/notes
                                                           ├── /api/tasks
                                                           ├── /api/sessions
                                                           ├── /api/exams
                                                           ├── /api/revision
                                                           ├── /api/ai (Growth AI — optional, consent-gated)
                                                           ├── /api/analytics
                                                           └── /api/dashboard, /search, /notifications, /journey, /feedback
```

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   npm --prefix frontend install
   ```
2. **Configure environment variables:**
   - Copy `backend/.env.example` → `backend/.env` and set `MONGODB_URI`, `JWT_SECRET`, and optional `GEMINI_API_KEY` / email credentials.
   - Copy `frontend/.env.example` → `frontend/.env` (`VITE_API_URL=http://localhost:5000/api`).
3. **Optional — Migrate legacy GrowthOS records (non-destructive, idempotent):**
   ```bash
   node backend/scripts/migrateLegacyGrowthOS.js --dry-run
   npm run migrate
   ```
4. **Run development servers:**
   ```bash
   npm run dev
   npm --prefix frontend run dev
   ```

---

## Verification

```bash
npm test
npm --prefix frontend run build
```

---

## Important Security & Privacy Notes

- Never commit `backend/.env` or API keys.
- All user records are strictly scoped to `req.user._id`.
- Growth AI only runs on user action with explicit consent; core features work without external AI keys (with clearly labeled local fallbacks).
- Deferred future features (Live Focus Rooms, Socket.IO collaboration, React Flow skill trees, 3D garden) are intentionally excluded from v1.0.
