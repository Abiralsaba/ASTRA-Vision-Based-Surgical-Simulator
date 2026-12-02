# ASTRA System Architecture

## 1. Architectural Overview

ASTRA separates real-time browser perception, deterministic surgical simulation, 3D WebGL2 visualization, and academic persistence into four independent TypeScript workspaces:

1. **`@astra/vision-engine` (`vision-engine/`):** Pure mathematical landmark feature extraction, adaptive signal stabilization (One Euro, EMA, Kalman), personalized calibration wizard, 8-state grab ownership machine, dedicated ES Web Worker (`hand-tracker.worker.ts`), and deterministic synthetic 21-landmark hand generator.
2. **`@astra/simulation-engine` (`simulation-engine/`):** Curated 9-specialty curriculum catalog, fixed-trocar laparoscopic fulcrum kinematics + analytical IK, deterministic assessment & 10 Hz replay recorder, in-browser XPBD soft-body membrane solver, hybrid WebSocket SOFA FEM adapter client, and deterministic core engines for Modules 1–5.
3. **`@astra/frontend` (`frontend/`):** React 19 + Vite 8 + Tailwind CSS v4 + Framer Motion + React Three Fiber + Drei + Rapier SPA. Implements Landing, Library, Specialty Selection, Mission Briefing, Interactive Camera Calibration, Fullscreen Virtual Operating Room (Full 3D + Experimental Webcam Overlay), Results/Replay, Auth, Student Dashboard, and Instructor Dashboard.
4. **`@astra/backend` (`backend/` + `database/`):** Express 5 REST API with Helmet, CORS, Zod schema validation, JWT authentication, role-based authorization (`student`, `instructor`, `admin`), and normalized 16-table MySQL/MariaDB persistence.

## 2. Privacy & Worker Network Containment

- All camera capture (`getUserMedia`) runs locally in the user's browser.
- Video frames are mirrored onto an offscreen canvas, converted to transferable `ImageBitmap` objects (strict single-frame-in-flight backpressure), and sent to `hand-tracker.worker.ts`.
- MediaPipe WASM and `hand_landmarker.task` are served strictly from same-origin `/mediapipe/`.
- `frontend/vite.config.ts` attaches `Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; worker-src 'self'` to worker and MediaPipe assets to prevent third-party telemetry calls.
- Zero video frames, images, or raw webcam data are transmitted to the Express API or stored in MySQL.

## 3. Computer Vision & 8-State Grab Pipeline

- **Decoupled Palm Center:** $P_{\text{palm}} = 0.40 L_0 + 0.15(L_5 + L_9 + L_{13} + L_{17})$, eliminating cursor drift when pinching fingertips together.
- **Monocular Relative Depth Proxy:** Aspect-corrected median of 7 stable palm bone lengths normalized against calibrated `neutralScale`.
- **Axial Wrist Twist:** Orthonormal palm frame $(\hat{l}, \hat{t}, \hat{n})$ transported via shortest-arc swing-twist decomposition relative to calibrated neutral wrist posture.
- **Interaction States:** `IDLE`, `HOVERING`, `GRAB_CANDIDATE`, `GRABBING`, `HOLDING`, `MANIPULATING`, `RELEASING`, `TRACKING_LOST`.
  - Hysteresis thresholds (`pinchActivateThreshold < pinchReleaseThreshold`) + temporal confirmation (`60 ms` grab / `50 ms` release) prevent chatter and false grabs.
  - Strict single-object ownership lock prevents nearby higher-priority objects or the opposite hand from stealing held items mid-grab.
  - Missing landmarks beyond `180 ms` transition safely into `TRACKING_LOST`, freezing instrument motion, disarming cutting blades, and preserving held-object ownership until stable reacquisition (`110 ms`).

## 4. Dual-Tier Medical Physics Architecture

| Tier | Engine | Modules | Properties |
|---|---|---|---|
| **Rigid-Body Physics** | Rapier (`@react-three/rapier`) + Raycast/Proximity Picker | M1 Instrument Pick & Place | Rigid tray colliders, single-object ownership, contact offset preservation |
| **Trocar Fulcrum Kinematics** | Analytical $R_y R_x R_z$ FK/IK (`fulcrumKinematics.ts`) | M2 Laparoscopic Peg Transfer | Zero trocar pivot drift (`< 1e-6 m`), rate-limited joints, armed mid-air bimanual handoff |
| **Surface Path & Safety Zones** | Curvilinear spline deviation (`incisionEngine.ts`) | M3 Incision Precision | Deliberate scalpel pinch gating, continuous lateral deviation (mm), vascular no-cut detection |
| **Educational Soft-Body (Primary)** | Browser XPBD Solver (`xpbdSoftBody.ts`) | M5 Deformable Tissue | 60 FPS in-browser elastic membrane, 4 substeps × 2 Gauss-Seidel passes, vertex-cluster grasping, strain heatmap |
| **Biomechanics FEM (Optional)** | Headless `SofaPython3` LGPL-2.1 WebSocket (`sofa_server.py`) | M5 Hybrid Adapter | Streams `Float32Array` FEM vertex positions over `ws://127.0.0.1:8765`, auto-falls back to XPBD if offline |

## 5. Normalized MySQL Schema (16 Tables)

Defined in `database/migrations/001_initial_schema.sql`:
`roles`, `users`, `surgical_specialties`, `operations`, `simulation_modules`, `learning_objectives`, `instruments`, `module_instruments`, `assessment_criteria`, `training_sessions`, `session_events`, `performance_metrics`, `achievements`, `user_achievements`, `instructor_assignments`, `student_progress`.
