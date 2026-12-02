# ASTRA Simulation Limitations & Engineering Disclosures

Transparency is an engineering requirement of ASTRA. Every user, student, and instructor should understand the physical, perceptual, and clinical boundaries of this platform.

## 1. Not a Clinically Validated Simulator
- ASTRA is strictly an **educational training and research platform**.
- Performance scores (`0–100`, grades `S`–`D`) are deterministic educational telemetry derived from virtual coordinates, timers, and collision flags. They do **not** represent clinical competency, surgical readiness, or medical board certification.

## 2. Monocular Webcam Depth Limitations
- Standard single-lens laptop webcams cannot measure true metric depth (Z-distance in millimeters).
- ASTRA estimates **relative depth** from calibrated apparent palm scale (`7-pair median palm bone length / neutralScale`).
- **Known Limitations:** Moving the torso/chair after calibration shifts the relative depth baseline (use the in-simulator **Recalibrate** button anytime). Rapid palm tilt toward/away from the camera can introduce slight apparent-scale foreshortening despite MediaPipe's 3D wrist-relative `z` compensation.

## 3. Lighting, Occlusion & Hardware Factors
- MediaPipe landmark accuracy degrades under strong backlighting, low ambient luminance (`< 45/255`), or heavy motion blur.
- When a hand overlaps the opposite hand or exits the framing box (`[0.04, 0.96]`) for `> 180 ms`, ASTRA intentionally transitions to `TRACKING_LOST`, freezes the instrument, and disarms active scalpel/cutting states to prevent unintended simulated tissue injury.
- Target frame rate is `>= 30 FPS` on modern Apple Silicon / desktop GPUs; lower-end integrated GPUs automatically fall back from MediaPipe `GPU` to `CPU` delegate inside the worker, which may increase inference latency.

## 4. Simplified Educational Physics vs. Biomechanical FEM
- **Modules 1–4** use rigid-body Rapier colliders, analytical trocar fulcrum kinematics, and surface-contact path geometry—not volumetric continuum mechanics.
- **Module 5 (Browser Default)** runs an original **XPBD (Extended Position-Based Dynamics)** surface membrane solver (`SoftTissueXPBDMesh`). While visually responsive and numerically stable at 60 FPS, XPBD stiffness depends on substep count and compliance tuning rather than calibrated patient-specific Young's modulus / Poisson's ratio tensors.
- **Module 5 (Optional SOFA Adapter):** True corotational Finite Element Method simulation requires running the separate native Python/C++ microservice (`simulation-engine/sofa-adapter/sofa_server.py`) with locally compiled LGPL-2.1 `SofaPython3` bindings (CPU-only on macOS Apple Silicon; `SofaCUDA` is unavailable on macOS).

## 5. Anatomical Fidelity & Roadmap Scope
- Procedural `.glb` instruments and anatomical assemblies (Heart, Brain, Liver, Kidney) are stylized educational models optimized for real-time WebGL2 clarity, not patient-specific CT/MRI DICOM reconstructions.
- Only the 5 completed modules (`Instrument Pick & Place`, `Laparoscopic Peg Transfer`, `Incision Precision Trainer`, `Anatomy Interaction Lab`, `Deformable Tissue Interaction`) are playable; all additional specialties and operations in the catalog are explicitly labeled `In Development` or `Planned`.
