# ASTRA | Vision-Based Surgical Simulator

**The Future of Surgical Training.**

ASTRA is an independent, production-quality educational surgical simulation platform where medical students select, grab, move, rotate, and manipulate virtual surgical instruments using their bare hands in front of a standard webcam—with zero VR headsets, controllers, or video uploads.

> **Educational & Research Disclaimer:** ASTRA is an educational training and research platform that supplements—rather than replaces—supervised medical training. It is not a clinically validated medical device or certification instrument.

---

## Core Capabilities

- **100% Local Computer Vision Engine (`vision-engine/`):** Self-hosted `@mediapipe/tasks-vision` WASM + `hand_landmarker.task` running inside an isolated ES Web Worker with strict HTTP worker CSP (`connect-src 'self'`). Zero webcam video frames ever leave your device.
- **Custom 8-State Grab & Object-Picking Engine:** Decoupled palm-anchor steering (`0.40·wrist + 0.15·4 MCPs`), aspect-corrected 7-pair median scale depth proxy, parallel-transported swing-twist wrist roll, selectable **One Euro / EMA / Kalman** filtering, hysteresis pinch thresholds, strict single-object ownership lock, and safe freeze on tracking loss.
- **9 Playable Surgical Training Modules + 9-Specialty Mission Library:**
  1. **Instrument Pick & Place** (`Basic Surgical Skills`) — Rapier rigid-body sterile tray, raycast/proximity priority selection, 4 surgical instruments.
  2. **Laparoscopic Peg Transfer** (`Laparoscopic Surgery`) — Fixed-trocar fulcrum kinematics ($R_y R_x R_z$), analytical IK, edge-triggered capture, armed mid-air bimanual handoff.
  3. **Incision Precision Trainer** (`General Surgery`) — Procedural wet vascularized tissue pad, deliberate scalpel engagement gating, millimeter path deviation, vascular danger zones.
  4. **Anatomy Interaction Lab** (`Cardiovascular Surgery`) — Sculpted multi-chamber beating 3D Heart, Brain, Liver, and Kidney atlas with hands-free orbit/zoom, clinical labels, and visual identification quiz.
  5. **Deformable Tissue Interaction** (`Neurosurgery`) — Real-time 60 FPS browser **XPBD** soft-tissue solver with strain monitoring + documented optional native **SofaPython3 (LGPL-2.1)** WebSocket FEM adapter.
  6. **Foreign Body Extraction** (`Emergency & Trauma`) — Constrained cylindrical trauma cavity retrieval of metallic, glass, and cortical bone fragments into an emerald specimen basin.
  7. **Curved Needle Manipulation** (`Basic Surgical Skills`) — 5-bite interrupted dermal suture arc drill with wrist pronation-supination alignment and progressive blue suture loop rendering.
  8. **CABG: LIMA-to-LAD Coronary Bypass** (`Cardiovascular Surgery`) — 4-stage off-pump beating-heart bypass operation (epicardial stabilizer lock, proximal/distal Bulldog micro-clamps, longitudinal LAD arteriotomy, and 4-stitch LIMA micro-anastomosis with synchronized Lead II ECG & LAD flow restoration).
  9. **Coronary & Great Vessel Mapping** (`Cardiovascular Surgery`) — Beating sculpted 3D human heart surgical landmark drill (LAD, LCx, RCA, Aortic Arch, Brachiocephalic Trunk, SVC, Pulmonary Trunk, LV Apex) with X-ray internal valve cutaway and BPM/cardioplegia arrest controls.
- **CV Filter Diagnostics Lab (`/diagnostics`), Surgical Audio Cues & Exports:** Interactive One Euro vs. EMA vs. Kalman waveform lab, procedural Web Audio haptic feedback cues, Cohort Leaderboard, MySQL-synced hand calibration profiles, and CSV/JSON clinical telemetry exports.
- **Deterministic Performance Assessment & Replay:** Transparent weighted scoring across completion time, accuracy, path deviation, smoothness, stability, economy of motion, and safety, paired with 10 Hz kinematic session replay.
- **Full-Stack Platform (`backend/` + `database/`):** Node.js + Express 5 REST API, normalized 16-table MySQL/MariaDB database, JWT authentication, Role-Based Access Control (Student & Instructor dashboards), cohort assignments, and editable rubric weights.

---

## Project Structure

```text
.
├── frontend/             # React 19, TypeScript, Vite 8, Tailwind v4, Framer Motion, R3F, Drei, Rapier
├── backend/              # Node.js, Express 5, TypeScript, MySQL2, JWT, Zod, RBAC
├── vision-engine/        # Standalone CV package (MediaPipe Worker, One Euro/EMA/Kalman, 8-State Grab Machine)
├── simulation-engine/    # Physics/kinematics/modules M1-M5, XPBD solver, Assessment Engine, SOFA adapter
├── medical-assets/       # Original procedural glTF 2.0 (.glb) surgical instruments & cardiac meshes
├── database/             # Normalized MySQL migrations (16 tables)
├── tests/                # Vitest unit, synthetic-vision, and live Express + MySQL integration tests
├── docs/                 # Supplementary technical notes
├── scripts/              # Local startup, MediaPipe self-host fetcher, and DB bootstrapper
├── ARCHITECTURE.md
├── DEVELOPMENT_PLAN.md
├── THIRD_PARTY_NOTICES.md
└── SIMULATION_LIMITATIONS.md
```

---

## macOS (Apple Silicon & Intel) Setup & Startup Instructions

### Prerequisites
- **Node.js** `>= 20` (tested on Node `v24.19.0` on Apple M4)
- **MySQL / MariaDB** (tested on macOS XAMPP MariaDB at `/Applications/XAMPP/xamppfiles/var/mysql/mysql.sock`)
- Optional **Python 3.11+** for `vision-engine/python/opencv_hand_verifier.py` or `simulation-engine/sofa-adapter/sofa_server.py`

### 1. Install Dependencies & Self-Host Local MediaPipe Assets
```bash
npm install
npm run setup:mediapipe
```
This copies the pinned MediaPipe WASM runtime and downloads the official Apache-2.0 `hand_landmarker.task` into `frontend/public/mediapipe/`.

### 2. Configure Environment Variables
```bash
cp .env.example .env
# Edit .env and set a strong JWT_SECRET plus your local MySQL credentials if non-default.
```

### 3. Start MySQL (XAMPP) & Run Database Migrations + Seed
Start MariaDB/MySQL via XAMPP Manager (or terminal):
```bash
sudo /Applications/XAMPP/xamppfiles/bin/mysql.server start
npm run db:setup
```

### 4. Launch ASTRA (Backend API + Frontend Dev Server)
```bash
npm run dev
```
- **Frontend Simulator:** `http://localhost:5173`
- **Backend API Health:** `http://127.0.0.1:4000/api/v1/health`

*(Or run individually: `npm run dev:backend` and `npm run dev:frontend`.)*

### Seeded Local Development Accounts
- **Student:** `student@astra.edu` / `AstraStudent2026!`
- **Student 2:** `student2@astra.edu` / `AstraStudent2026!`
- **Instructor:** `instructor@astra.edu` / `AstraInstructor2026!`

### 5. Optional: Launch Native SOFA / Protocol Adapter (`ws://127.0.0.1:8765`)
See [simulation-engine/sofa-adapter/README.md](simulation-engine/sofa-adapter/README.md) for running the optional headless `SofaPython3` (LGPL-2.1) WebSocket service on macOS.

---

## Verification & Testing

```bash
npm run typecheck   # Strict tsc --noEmit across all 4 workspaces
npm test            # Unit + Synthetic Vision + Physics M1–M5 + Live Express/MySQL API tests
npm run build       # Production Vite bundle + backend typecheck
```
