# ASTRA Native SOFA Framework Adapter (LGPL-2.1 Architecture)

## Feasibility Summary (macOS Apple Silicon `arm64`)

Based on our Phase 1 audit of `sofa-framework/sofa` (`v26.12.99`, commit `7b976d78`):

1. **No Browser/WebAssembly Build Exists:** SOFA contains zero Emscripten/WASM targets and depends on C++20, Boost, Eigen, dynamic `dlopen` plugins, and native Python bindings.
2. **Apple Silicon (`osx-arm64`) Constraints:** Officially supported via `pixi`/Conda (CPU-only; `SofaCUDA` is disabled on macOS). Compiling from source requires ~15–35 minutes on Apple M4.
3. **License Hygiene:** Core SOFA libraries and `SofaPython3` are **LGPL-2.1-or-later**. ASTRA's adapter communicates over a local WebSocket boundary and strictly avoids GPL-2.0 components (`runSofa`, `SofaPhysicsAPI`, `HeadlessRecorder`).

## Protocol (`ws://127.0.0.1:8765`)

- **Client → Server (JSON):**
  - `{"type": "step", "dt": 0.0166, "tools": [{"id": "right-forceps", "position": {"x": 0, "y": 0, "z": 0}, "radius": 0.045, "grasping": true}]}`
  - `{"type": "reset"}`
- **Server → Client:**
  - JSON metadata frame: `{"strain": 0.24, "info": "sofa-python3-corotational-fem"}`
  - Binary `Float32Array` frame: flat `(N * 3)` surface vertex coordinates consumed directly by Three.js `BufferAttribute`.

## Running on macOS Apple Silicon

### Option A: Protocol Test Mode (No SOFA Compilation Required)
```bash
/opt/homebrew/bin/python3.11 -m venv .venv-sofa
source .venv-sofa/bin/activate
pip install numpy websockets
python simulation-engine/sofa-adapter/sofa_server.py
```

### Option B: Full Corotational FEM via `pixi` + `SofaPython3`
```bash
# Install pixi: https://pixi.sh
cd /Users/abiralsaba/Documents/HackThon/reference-research/sofa
pixi run -e supported-plugins build
# Launch sofa_server.py with SOFA_ROOT & PYTHONPATH pointing to the built SofaPython3 bindings
```

When `sofa_server.py` is offline, ASTRA automatically runs its in-browser **XPBD Soft-Body Engine** (`SoftTissueXPBDMesh`) at 60 FPS with zero latency.
