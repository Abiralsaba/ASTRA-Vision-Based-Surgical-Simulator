"""
ASTRA Optional Native SOFA Biomechanics Adapter Service (LGPL-2.1 Core Only).

Architecture:
- Uses standalone headless SofaPython3 (`import Sofa, Sofa.Simulation`) without linking
  GPL-2.0 components (`runSofa`, `SofaPhysicsAPI`, `HeadlessRecorder`).
- Steps a corotational tetrahedral FEM mesh (`EulerImplicitIntegrationScheme`,
  `CGLinearSolver`, `TetrahedronFEMForceField`, `FixedProjectiveConstraint`) and streams
  deformed surface `Float32Array` vertex positions over WebSocket (`ws://127.0.0.1:8765`)
  to ASTRA's browser Three.js `SofaHybridSoftBodyAdapter`.
- When SOFA is not installed in the active Python environment, gracefully falls back
  to a pure NumPy mass-spring verification mock so the WebSocket transport protocol
  can still be tested on macOS Apple Silicon without a 30-minute C++20 SOFA build.
"""

from __future__ import annotations

import asyncio
import json
import math
import os
from typing import Any

import numpy as np

try:
    import Sofa  # type: ignore
    import Sofa.Simulation  # type: ignore

    SOFA_AVAILABLE = True
except ImportError:
    SOFA_AVAILABLE = False


class TissueBackendBase:
    backend_label = "unknown"

    def reset(self) -> None:
        raise NotImplementedError

    def step(self, dt: float, tools: list[dict[str, Any]]) -> tuple[np.ndarray, float]:
        raise NotImplementedError


class SofaCorotationalFemBackend(TissueBackendBase):
    """Headless SOFA LGPL-2.1 corotational tetrahedral FEM scene."""

    backend_label = "sofa-python3-corotational-fem"

    def __init__(self, cols: int = 20, rows: int = 16, width: float = 0.68, depth: float = 0.52):
        self.cols = cols
        self.rows = rows
        self.width = width
        self.depth = depth
        self.root = self._build_scene()
        Sofa.Simulation.init(self.root)
        self.rest = np.array(self.dofs.position.value, dtype=np.float32).copy()

    def _build_scene(self) -> Any:
        root = Sofa.Core.Node("ASTRA_SOFA_Root")
        root.gravity = [0.0, 0.0, 0.0]
        root.dt = 1.0 / 60.0

        for plugin in [
            "Sofa.Component.StateContainer",
            "Sofa.Component.Topology.Container.Grid",
            "Sofa.Component.Topology.Container.Dynamic",
            "Sofa.Component.Topology.Mapping",
            "Sofa.Component.Mass",
            "Sofa.Component.SolidMechanics.FEM.Elastic",
            "Sofa.Component.ODESolver.Backward",
            "Sofa.Component.LinearSolver.Iterative",
            "Sofa.Component.Constraint.Projective",
            "Sofa.Component.Engine.Select",
        ]:
            root.addObject("RequiredPlugin", pluginName=plugin)

        root.addObject("DefaultAnimationLoop")

        tissue = root.addChild("SoftTissueFEM")
        tissue.addObject("EulerImplicitSolver", rayleighStiffness=0.1, rayleighMass=0.1)
        tissue.addObject("CGLinearSolver", iterations=25, tolerance=1e-6, threshold=1e-6)
        tissue.addObject(
            "RegularGridTopology",
            name="grid",
            nx=self.cols + 1,
            ny=2,
            nz=self.rows + 1,
            xmin=-self.width * 0.5,
            xmax=self.width * 0.5,
            ymin=-0.04,
            ymax=0.02,
            zmin=-self.depth * 0.5,
            zmax=self.depth * 0.5,
        )
        self.dofs = tissue.addObject("MechanicalObject", name="dofs", template="Vec3d")
        tissue.addObject("UniformMass", totalMass=0.45)
        tissue.addObject("HexahedronFEMForceField", youngModulus=18000.0, poissonRatio=0.45, method="large")
        tissue.addObject(
            "BoxROI",
            name="bottomFix",
            box=[-self.width, -0.05, -self.depth, self.width, -0.03, self.depth],
        )
        tissue.addObject("FixedProjectiveConstraint", indices="@bottomFix.indices")
        return root

    def reset(self) -> None:
        Sofa.Simulation.reset(self.root)

    def step(self, dt: float, tools: list[dict[str, Any]]) -> tuple[np.ndarray, float]:
        # Apply gentle kinematic proximity displacement on top surface nodes before stepping FEM
        pos = np.array(self.dofs.position.value, dtype=np.float32)
        for tool in tools:
            tp = tool.get("position", {})
            tx, ty, tz = float(tp.get("x", 0)), float(tp.get("y", 0)), float(tp.get("z", 0))
            radius = max(float(tool.get("radius", 0.045)), 0.03)
            deltas = pos - np.array([tx, ty, tz], dtype=np.float32)
            dists = np.linalg.norm(deltas, axis=1)
            mask = dists < radius
            if np.any(mask):
                if tool.get("grasping"):
                    pos[mask] = pos[mask] * 0.7 + np.array([tx, ty, tz], dtype=np.float32) * 0.3
                else:
                    dirs = deltas[mask] / np.maximum(dists[mask][:, None], 1e-5)
                    pos[mask] += dirs * (radius - dists[mask])[:, None] * 0.35
        self.dofs.position.value = pos
        Sofa.Simulation.animate(self.root, min(max(dt, 1 / 120), 1 / 30))

        updated = np.array(self.dofs.position.value, dtype=np.float32)
        top_count = (self.cols + 1) * (self.rows + 1)
        surface = updated[-top_count:]
        disp = np.linalg.norm(updated - self.rest, axis=1)
        peak_strain = float(min(np.max(disp) / 0.16, 1.5))
        return surface.reshape(-1), peak_strain


class NumpyProtocolMockBackend(TissueBackendBase):
    """Lightweight protocol test backend when native SOFA binaries are not installed."""

    backend_label = "numpy-protocol-mock (install SOFA via pixi for FEM)"

    def __init__(self, cols: int = 20, rows: int = 16, width: float = 0.68, depth: float = 0.52):
        xs = np.linspace(-width * 0.5, width * 0.5, cols + 1, dtype=np.float32)
        zs = np.linspace(-depth * 0.5, depth * 0.5, rows + 1, dtype=np.float32)
        grid = []
        for r, z in enumerate(zs):
            v = r / rows - 0.5
            for c, x in enumerate(xs):
                u = c / cols - 0.5
                y = 0.032 * math.cos(u * math.pi) * math.cos(v * math.pi)
                grid.append([x, y, z])
        self.rest = np.array(grid, dtype=np.float32)
        self.pos = self.rest.copy()

    def reset(self) -> None:
        self.pos = self.rest.copy()

    def step(self, dt: float, tools: list[dict[str, Any]]) -> tuple[np.ndarray, float]:
        self.pos += (self.rest - self.pos) * min(1.0, dt * 8.0)
        for tool in tools:
            tp = tool.get("position", {})
            target = np.array([float(tp.get("x", 0)), float(tp.get("y", 0)), float(tp.get("z", 0))], dtype=np.float32)
            radius = max(float(tool.get("radius", 0.05)), 0.04)
            delta = self.pos - target
            d = np.linalg.norm(delta, axis=1)
            mask = d < radius
            if np.any(mask):
                if tool.get("grasping"):
                    self.pos[mask] += (target - self.pos[mask]) * 0.35
                else:
                    self.pos[mask] += (delta[mask] / np.maximum(d[mask][:, None], 1e-5)) * (radius - d[mask])[:, None] * 0.5
        disp = np.linalg.norm(self.pos - self.rest, axis=1)
        return self.pos.reshape(-1), float(min(np.max(disp) / 0.14, 1.5))


async def serve(host: str = "127.0.0.1", port: int = 8765) -> None:
    try:
        import websockets  # type: ignore
    except ImportError as exc:
        raise SystemExit("Install websockets first: pip install websockets numpy") from exc

    backend: TissueBackendBase = SofaCorotationalFemBackend() if SOFA_AVAILABLE else NumpyProtocolMockBackend()
    print(f"[ASTRA SOFA Adapter] Listening on ws://{host}:{port} | backend={backend.backend_label}")

    async def handler(ws: Any) -> None:
        await ws.send(json.dumps({"info": backend.backend_label, "sofaInstalled": SOFA_AVAILABLE}))
        async for raw in ws:
            try:
                msg = json.loads(raw)
            except json.JSONDecodeError:
                continue
            if msg.get("type") == "reset":
                backend.reset()
                continue
            if msg.get("type") == "step":
                dt = float(msg.get("dt", 1 / 60))
                tools = msg.get("tools", [])
                verts, strain = backend.step(dt, tools)
                await ws.send(json.dumps({"strain": round(strain, 4), "info": backend.backend_label}))
                await ws.send(verts.astype(np.float32).tobytes())

    async with websockets.serve(handler, host, port):
        await asyncio.Future()


if __name__ == "__main__":
    host = os.environ.get("SOFA_ADAPTER_HOST", "127.0.0.1")
    port = int(os.environ.get("SOFA_ADAPTER_PORT", "8765"))
    asyncio.run(serve(host, port))
