# Changelog

All notable feature milestones for **ASTRA | Vision-Based Surgical Simulator**.

## [1.1.0] — Expanded Surgical Modules, Audio Haptics, CV Lab & Cohort Exports
### Added
- **Module 6 (`trauma-foreign-body`) — Foreign Body Extraction:** Narrow recessed trauma corridor collision detection, 3 deeply lodged fragments (metallic, glass, cortical bone), strict single-fragment pinch ownership, and emerald specimen basin deposition.
- **Module 7 (`basic-needle-manipulation`) — Curved Needle Manipulation:** 5 paired glowing entry/exit dermal rings across a wet tissue seam with wrist-roll alignment scoring and progressive blue polypropylene suture loops.
- **Procedural Web Audio Surgical Feedback (`surgicalAudio.ts`):** Synthesized sterile grab clicks, objective chimes, warning double-pulses, and session completion chords with HUD mute toggle (`M`).
- **CV Motion Stabilization & Filter Diagnostics Lab (`/diagnostics`):** Live interactive side-by-side benchmark comparing One Euro, EMA, and Kalman filters across tremor amplitude and outlier spikes.
- **In-Simulator Gesture Guide & Accessibility Shortcuts (`GestureGuideModal.tsx`, `useSimulatorShortcuts.ts`):** Live 8-state machine pills, pinch gauge, and keyboard hotkeys (`P/Esc`, `R`, `F`, `M`, `G`, `1-5`).
- **Academic Cohort Leaderboard (`GET /api/v1/leaderboard`):** Ranked personal bests powered by MySQL `student_progress`.
- **Telemetry Export:** One-click JSON/CSV export on Results Page + RBAC-protected Instructor Cohort CSV export (`GET /api/v1/dashboard/instructor/export.csv`).
- **MySQL Calibration Persistence (`002_user_preferences.sql`, `/api/v1/profile/calibration`):** Syncs personalized hand calibration profiles across sessions.
- **GitHub Actions CI (`.github/workflows/ci.yml`):** Automated typecheck, unit test, and build verification.

## [1.0.0] — Initial Platform Architecture & Core Surgical Modules
- Monorepo architecture (`vision-engine`, `simulation-engine`, `frontend`, `backend`, `medical-assets`, `database`, `tests`).
- Local-first self-hosted MediaPipe WASM Web Worker with strict CSP containment.
- Playable Modules M1–M5 (Instrument Pick & Place, Laparoscopic Peg Transfer, Incision Precision Trainer, Multi-Organ Anatomy Interaction Lab, XPBD Deformable Tissue Interaction + LGPL-2.1 `SofaPython3` WebSocket adapter).
- Normalized 16-table MySQL schema, JWT auth, RBAC Student & Instructor dashboards, and 10 Hz kinematic replay.
