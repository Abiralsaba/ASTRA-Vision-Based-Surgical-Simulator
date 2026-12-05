# Changelog

All notable feature milestones for **ASTRA | Vision-Based Surgical Simulator**.

## [1.2.0] — Precision Hand Calibration Overhaul, Sculpted 3D Heart & Real Cardiac Operations
### Added
- **Sculpted Beating 3D Human Heart (`AnatomicalHeart3D.tsx`):** Anatomically contoured ventricular apex & interventricular sulcus, procedural striated myocardial PBR textures, left/right atria & auricles, aortic arch with all 3 supra-aortic branches (brachiocephalic, left common carotid, left subclavian), bifurcating pulmonary trunk, SVC/IVC, full LAD/D1/D2/LCx/RCA/Great Cardiac Vein coronary tree, X-ray internal valve annuli, and dual-phase cardiac cycle motion.
- **Module 8 (`cardio-cabg-anastomosis`) — Off-Pump CABG (LIMA-to-LAD Coronary Bypass):** 4-stage beating-heart revascularization (Octopus epicardial stabilizer damping, proximal/distal Bulldog micro-clamps, longitudinal LAD arteriotomy, and 4-stitch 7-0 Prolene LIMA anastomosis restoring distal LAD perfusion from 22% to 96%).
- **Module 9 (`cardio-vessel-id`) — Coronary & Great Vessel Mapping:** 8-landmark beating-heart surgical probe drill with X-ray internal valve cutaway and adjustable 72/95/0 BPM cardioplegia arrest controls.
- **Live Synchronized Cardiac Monitor (`CardiacMonitorHUD.tsx`):** 60 FPS Lead II ECG oscilloscope, ABP, LAD flow %, and ectopic PVC flash alerts.
### Fixed
- **Pixel-Matched Webcam Calibration & Live Verification Sandbox:** Synchronized webcam video & 21-landmark overlay aspect ratio 1:1, expanded laptop distance bounds with explicit `TOO CLOSE / TOO FAR` feedback, added 380 ms brief-glitch grace tolerance & palm-stillness gating, added Step 4 live grab/drop verification sandbox, added 1-click **Re-Center** inside the simulator HUD, and aligned tabletop XY→XZ coordinate mapping.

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
