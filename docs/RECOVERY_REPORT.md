# GrowthOS 2.1 — Recovery Report

**Date:** 2026-12-27  
**Workspace:** `c:\Users\mites\Desktop\Garden`  
**Status:** Baseline recovered and verified (`15/15` backend tests pass, `vite build` passes in `4.29s`).

## 1. Issues Discovered
1. **Missing `frontend/src` source files (P0 — RESOLVED)**
   - All subdirectories under `frontend/src/` (`api`, `assets`, `components`, `context`, `lib`, `pages`, `utils`) were empty.
   - `frontend/src/App.jsx` imported 20+ GrowthOS 2.0 modules that were missing from disk.
2. **Corrupted `node_modules` in root and `frontend/` (P0 — RESOLVED)**
   - Root `node_modules` was missing internal files in `zod`, `mongoose`, and `jws`.
   - `frontend/node_modules` was missing `vite/bin/vite.js`.
3. **Filesystem reparse-point attributes (Confirmed)**
   - `package.json` reported `Archive, ReparsePoint` attributes, consistent with cloud-sync placeholder/reparse-point issues affecting `node_modules` and untracked files.
4. **Windows PowerShell & Application Control constraints**
   - `npm.ps1` is blocked by PowerShell execution policy (use `npm.cmd`).
   - `oxlint` native binding (`@oxlint/binding-win32-x64-msvc/oxlint.win32-x64-msvc.node`) is blocked by Windows Application Control policy (`ERR_DLOPEN_FAILED`).

## 2. Recovery Source & Backup
- **Preferred recovery archive found:** `c:\Users\mites\Desktop\Garden (2).zip` (95 MB, modified `2026-12-24`).
- **Pre-recovery backup:** Saved to `C:\Users\mites\.gemini\antigravity\brain\d324228c-7814-40c2-b716-524edd1f6f65\scratch\backup_before_recovery`.
- **Extracted staging directory:** `C:\Users\mites\.gemini\antigravity\brain\d324228c-7814-40c2-b716-524edd1f6f65\scratch\recovered_frontend_src`.
- **Restored files:** **63 missing files** restored into `frontend/src/`; 4 existing files (`App.css`, `App.jsx`, `index.css`, `main.jsx`) preserved without overwriting.
- **No downgrade to v1** was performed.

## 3. Dependency Reinstallation Results
| Package | Command | Result | Audit Summary |
|---|---|---|---|
| Root (`growthos@2.0.0`) | `npm.cmd ci` | Exit 0 (174 packages, 15s) | 11 vulnerabilities (4 moderate, 4 high, 3 critical) — review before updating |
| Frontend (`frontend@2.0.0`) | `npm.cmd --prefix frontend ci` | Exit 0 (270 packages, 40s) | 45 vulnerabilities (1 moderate, 43 high, 1 critical) — review before updating |

- `npm.cmd ls --depth=0` (root): clean, zero missing/invalid packages.
- Node.js version: `v24.22.1`.

## 4. Verification Results
- **Backend tests (`npm.cmd test`):** **15 pass / 0 fail** (`engines.test.js`, `growthos.test.js`, `integration.test.js`, duration `1876ms`).
- **Frontend production build (`npm.cmd --prefix frontend run build`):** **PASS** (`949 modules transformed`, built in `4.29s`).
  - Note: Vite reports chunk-size warning for `KnowledgeGardenPage` (`623.28 kB` minified / `195.60 kB` gzip).
- **Frontend lint (`npm.cmd --prefix frontend run lint`):** **BLOCKED** by Windows Application Control policy blocking `@oxlint/binding-win32-x64-msvc`.

## 5. `growthRoutes.js` vs `dashboardRoutes.js` Findings
- **Overlapping (already mounted in `dashboardRoutes.js`):**
  - `GET /api/search`, `GET /api/notifications`, `POST /api/notifications/read-all`, `POST /api/notifications/:id/read`, `POST /api/feedback`, `GET /api/journey`.
- **Unmounted in `growthRoutes.js`:**
  - `/onboarding/*`, `/today/*`, `/journey/goals/*`, `/journey/roadmaps/*`, `/journey/skills/*`, `/journey/milestones/*`, `/learning/*`, `/garden/*`, `/portfolio/:slug`, `/admin/*`.
- Recommendation: Do not blindly mount `growthRoutes.js`. Consolidate overlapping routes and verify frontend consumers before mounting in Phase 3.

## 6. Environment Check
Variable names present in `backend/.env` (values intentionally never read or printed):
`MONGODB_URI`, `JWT_SECRET`, `PORT`, `GEMINI_API_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`.

## 7. Remaining Blockers & Recommended Next Steps
1. Optionally copy workspace outside OneDrive/cloud-synced folder (e.g. `C:\Dev\GrowthOS`) to prevent future reparse-point corruption.
2. Address `oxlint` Windows Application Control block (or run lint in CI/Linux).
3. Proceed to Phase 1 (dependency vulnerability triage) and Phase 3 (route consolidation for `growthRoutes.js`).
