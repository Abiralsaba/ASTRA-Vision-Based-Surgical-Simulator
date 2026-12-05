# Third-Party Notices & License Compliance Audit

ASTRA is an independent original codebase with a fresh Git commit history. All reference repositories acquired for technical study are maintained strictly outside this repository.

## 1. Third-Party Runtime Dependencies & Models

| Component | Version / Source | License | Usage in ASTRA |
|---|---|---|---|
| **@mediapipe/tasks-vision** & `hand_landmarker.task` | `^1.2.3` / Google MediaPipe | **Apache-2.0** | Local in-browser hand landmark inference via self-hosted WASM (`frontend/public/mediapipe/`). |
| **Three.js** | `^0.187.0` | **MIT** | Core WebGL2 3D rendering engine and procedural geometry generation. |
| **@react-three/fiber** & **@react-three/drei** | `^9.8.2` / `^10.7.9` | **MIT** | Declarative React 3D scene composition and helper abstractions. |
| **@react-three/rapier** / `@dimforge/rapier3d` | `^2.2.0` | **Apache-2.0 / MIT** | Rigid-body physics simulation in virtual operating workspace. |
| **React**, **React DOM**, **React Router** | `^19.3.1` / `^7.18.7` | **MIT** | Frontend UI framework and routing. |
| **Tailwind CSS** & **Framer Motion** | `^4.3.5` / `^14.14.0` | **MIT** | Utility styling and motion transitions. |
| **Recharts**, **Lucide React**, **Zustand** | `^3.11.3` / `^1.86.0` / `^5.1.0` | **MIT / ISC** | Assessment charts, icons, and client state management. |
| **Express**, **mysql2**, **Zod**, **bcryptjs**, **jsonwebtoken**, **Helmet**, **CORS** | Current pinned versions in `backend/package.json` | **MIT** | Backend REST API, database driver, validation, and authentication. |
| **HuBMAP Human Reference Atlas — Heart & Blood Vasculature (Female v1.3)** | Kristen Browne & Heidi Schlehlein (2024), `doi:10.48539/HBM449.SHRV.225` & `doi:10.48539/HBM322.KKFC.394` | **CC-BY-4.0** | Adapted into `frontend/public/models/cardiac-hero.glb` (segmented `chambers`, `vessels`, `coronaries` meshes) with glass & clinical wet-myocardial shaders and cardiac cycle animation across Landing Hero, Cardiac Anatomy Lab, Coronary Mapping, and Off-Pump CABG. |
| **HuBMAP Human Reference Atlas — Liver, Female v1.2** | Kristen Browne and Heidi Schlehlein (2024), [source and license](https://doi.org/10.48539/HBM599.GZLD.639) | **CC BY 4.0** | Selected surfaces and landmarks were centered, scaled, simplified, compressed, and recolored for the Anatomy Lab. |
| **Poly Haven — Lebombo Studio Panorama** | Greg Zaal (`https://polyhaven.com/a/lebombo`) | **CC0 (Public Domain)** | Self-hosted equirectangular studio reflection environment (`frontend/public/images/heart-studio.webp`). |

## 2. Reference Repository Audit & Exclusion Record

All five reference repositories were analyzed in an isolated local research directory outside ASTRA:

1. **LapSim-AI** (`https://github.com/Mbjaradat/LapSim-AI`, commit `66e8f03ae90fd169fd2f837fa20e49007e3f6ba3`)
   - **License:** Apache-2.0 (Copyright 2026 Mohammad Jaradat) for original source & procedural assets; **3D Slicer v1.0** for SPL Liver Atlas VTK assets.
   - **ASTRA Disposition:** Clean-room original TypeScript architecture authored for ASTRA; mathematical inspirations (palm-center steering weighting, aspect-corrected 7-pair scale proxy, swing-twist axial roll, worker CSP telemetry containment, and fixed-trocar fulcrum kinematics) are hereby acknowledged under Apache-2.0 principles. **SPL Liver Atlas VTK files and derived Blender scenes were strictly excluded** to avoid 3D Slicer v1.0 distribution restrictions.

2. **SOFA Framework** (`https://github.com/sofa-framework/sofa`, v26.12.99, commit `7b976d788ad797f204206ffdf74f62eddfccfc4a`)
   - **License:** LGPL-2.1-or-later for core framework/components/SofaPython3; GPL-2.0-or-later for `applications/projects/*` (`runSofa`, `SofaPhysicsAPI`) and `HeadlessRecorder`.
   - **ASTRA Disposition:** Zero SOFA source code is copied or bundled into ASTRA. The optional standalone Python service `simulation-engine/sofa-adapter/sofa_server.py` communicates over a process-isolated WebSocket boundary and references only LGPL-2.1 headless `SofaPython3` APIs, strictly excluding all GPL-2.0 components.

3. **DejaVu** (`https://github.com/rouge1616/DejaVu`, commit `070910db7d4217f8f877805af08b4d10f6c65dc1`)
   - **License:** **None (Unlicensed / All Rights Reserved)**; internal mesh headers also reference unattributed MICCAI 2012 / ISMAR 13 / CAD / intra-operative image datasets.
   - **ASTRA Disposition:** **Strictly study-only.** Zero code, scripts, 3D meshes, or textures were copied or derived into ASTRA.

4. **Hand-Gesture-Drag-Drop** (`https://github.com/naakaarafr/Hand-Gesture-Drag-Drop`, commit `99d708f7aebf080b6cf5a3b2d71cdcd44e04411b`)
   - **License:** MIT (Copyright 2025 Divvyansh Kudesiaa).
   - **ASTRA Disposition:** Studied only for interaction anti-patterns (missing ownership lock, fixed pixel thresholds). Zero code reused.

5. **object-pick-with-hands** (`https://github.com/rnnh-code/object-pick-with-hands`, commit `65362ab780d2f1a1f486998a34e35632470e643c`)
   - **License:** **None (Unlicensed / All Rights Reserved)**.
   - **ASTRA Disposition:** **Strictly study-only.** Zero code, styles, or assets copied into ASTRA.
