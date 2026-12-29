# Bloompath — Product Requirements Document (PRD)

**Product Name:** Bloompath  
**Previous Name:** GrowthOS (Internal Version: GrowthOS 2.0)  
**Tagline:** Learn. Focus. Achieve. Grow.  
**Category:** AI-Powered Adaptive Learning & Personal Growth Platform

---

## 1. Vision & USP

Bloompath connects **planning, learning, execution, revision, skill assessment, and personal growth** into one continuous adaptive feedback loop. Every meaningful action updates activity events, skill mastery estimates, revision schedules, XP ledger, growth garden, insights, and future daily plans.

## 2. Target Audience

College students, software developers, placement preparation candidates, self-learners, working professionals, and personal development seekers.

## 3. Core Public Experience

- Complete public marketing site with original botanical visual identity (Deep Forest `#102B23`, Leaf Green `#BFEA9B`, Warm Ivory `#F6F5ED`, Growth Green `#52966B`, Soft Gold `#E8C77A`, Muted Lavender `#A8A5D6`).
- Pages: Home (`/`), Features (`/features`), How It Works (`/how-it-works`), About (`/about`), Interactive Demo (`/demo`), Contact (`/contact`), Privacy Policy (`/privacy`), Terms of Service (`/terms`), Login (`/login`), Register (`/register`), Forgot Password (`/forgot-password`), Reset Password (`/reset-password`), Email Verification (`/verify-email`), Public Portfolio (`/p/:slug`), Custom 404.
- Zero fake testimonials, fake user counts, or fake company logos. Legal pages clearly marked for owner review.

## 4. Seven Primary Authenticated Modules

1. **Today (`/today`)** — Daily execution hub: greeting, energy check-in, available time, adaptive daily plan (approve/edit/lock/skip/regenerate), top 3 priorities, deadlines, due revisions, quick task/focus, skill progress, XP today, garden preview, AI recommendation, end-of-day reflection, Comeback Mode.
2. **My Journey (`/journey`)** — Multiple goals, editable structured AI/manual roadmaps, interactive React Flow skill tree (pan/zoom/search/dependencies/cycle detection/overrides), evidence-based Skill Mastery Engine.
3. **Planner (`/planner`)** — Full task manager (subtasks, tags, duration, recurrence, linked goals/skills/milestones, bulk actions, history), List + drag-and-drop Kanban + Calendar (Day/Week/Month) + Today + Upcoming + Routines + Smart Planning suggestions.
4. **Learning Studio (`/studio`)** — Knowledge Hub (Tiptap rich text + Markdown + syntax-highlighted code blocks, folders, tags, search, autosave, duplicate, archive, export, safe PDF/TXT import), AI Note Intelligence (summaries, concepts, flashcards, outlines, explanations), Flashcard decks & FSRS Spaced Revision, Adaptive Quiz Engine (MCQ & short answer, weak-topic detection, idempotent rewards).
5. **Focus Space (`/focus`)** — Timestamp-persisted Pomodoro/Stopwatch/Custom timer, breaks, task/skill linking, ambient Web Audio soundscapes, distraction logging, session history, quality rating, plus Socket.IO Private Live Focus Rooms (room code/invite, presence, server-authoritative timer, host controls, readiness, reconnection, removal/report, expiration).
6. **My Garden (`/garden`)** — Interactive SVG botanical garden with species, growth stages, skill-linked plants, unlockable trees/flowers/decorations/pathways/monuments, pan/zoom, decoration placement, day/night & seasonal themes, snapshot export, XP/levels/achievements ledger.
7. **Growth Insights (`/insights`)** — Accurate timezone-aware analytics, GitHub-style Activity Heatmap, Reality Check Engine (planned vs actual), Productivity Profile (non-diagnostic), weak-topic analysis, and grounded Personal AI Growth Coach.

## 5. Secondary Navigation & Platform

- My Profile (`/profile`), Growth Portfolio (`/portfolio` + public `/p/:slug`), Notifications (`/notifications`), Settings (`/settings`), Help & Feedback (`/feedback`), Minimal Admin Console (`/admin`, RBAC-protected).
- Global search & keyboard Command Palette (`Ctrl+K` / `Cmd+K`).
- Installable PWA with offline shell + safe offline note editing & sync.

## 6. Explicitly Out of Scope

Generic chatbot, social feed, competitive public leaderboards, video/voice calls, course marketplace, school LMS, expense tracking, AI resume builder, full DMS, cryptocurrency, 3D worlds, native mobile apps.
