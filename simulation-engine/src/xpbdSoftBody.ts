import type { Vec3 } from '@astra/vision-engine';

export interface SoftBodyVertexState {
  positions: Float32Array;
  restPositions: Float32Array;
  indices: Uint32Array;
  peakStrain: number;
  activeGraspCount: number;
  backend: 'xpbd-browser' | 'sofa-fem-ws';
}

export interface SoftBodyToolContact {
  id: string;
  position: Vec3;
  radius: number;
  grasping: boolean;
}

export interface SoftBodySolverAdapter {
  readonly backendName: 'xpbd-browser' | 'sofa-fem-ws';
  step(dt: number, tools: SoftBodyToolContact[]): SoftBodyVertexState;
  reset(): void;
  getState(): SoftBodyVertexState;
}

interface DistanceConstraint {
  i: number;
  j: number;
  restLen: number;
  compliance: number;
}

/**
 * Real-time in-browser Extended Position-Based Dynamics (XPBD) soft-tissue membrane solver.
 * Provides stable elastic indentation, forceps cluster grasping, retraction tension,
 * and strain monitoring at 60 FPS with zero NaN/divergence risk.
 *
 * Clearly distinguished from continuum FEM (see sofa-adapter/ for optional LGPL-2.1 SOFA FEM).
 */
export class SoftTissueXPBDMesh implements SoftBodySolverAdapter {
  readonly backendName = 'xpbd-browser' as const;
  readonly cols: number;
  readonly rows: number;
  readonly width: number;
  readonly depth: number;

  private readonly vertexCount: number;
  private positions: Float32Array;
  private prevPositions: Float32Array;
  private restPositions: Float32Array;
  private invMass: Float32Array;
  private indices: Uint32Array;
  private constraints: DistanceConstraint[] = [];
  private graspAnchors: Map<string, Array<{ idx: number; offset: Vec3 }>> = new Map();
  private peakStrain = 0;

  constructor(cols = 20, rows = 16, width = 0.68, depth = 0.52) {
    this.cols = cols;
    this.rows = rows;
    this.width = width;
    this.depth = depth;
    this.vertexCount = (cols + 1) * (rows + 1);

    this.positions = new Float32Array(this.vertexCount * 3);
    this.prevPositions = new Float32Array(this.vertexCount * 3);
    this.restPositions = new Float32Array(this.vertexCount * 3);
    this.invMass = new Float32Array(this.vertexCount);

    const triList: number[] = [];
    const idxOf = (c: number, r: number) => r * (cols + 1) + c;

    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const i = idxOf(c, r);
        const u = c / cols - 0.5;
        const v = r / rows - 0.5;
        const x = u * width;
        const z = v * depth;
        // Gentle organic dome curvature matching surgical parenchymal contour
        const y = 0.032 * Math.cos(u * Math.PI) * Math.cos(v * Math.PI);

        this.positions[i * 3] = x;
        this.positions[i * 3 + 1] = y;
        this.positions[i * 3 + 2] = z;

        // Pin perimeter border cleanly to the surgical tray frame
        const isBorder = r === 0 || r === rows || c === 0 || c === cols;
        this.invMass[i] = isBorder ? 0 : 1.0;
      }
    }

    this.prevPositions.set(this.positions);
    this.restPositions.set(this.positions);

    const addEdge = (a: number, b: number, compliance: number) => {
      const dx = this.restPositions[b * 3] - this.restPositions[a * 3];
      const dy = this.restPositions[b * 3 + 1] - this.restPositions[a * 3 + 1];
      const dz = this.restPositions[b * 3 + 2] - this.restPositions[a * 3 + 2];
      this.constraints.push({
        i: a,
        j: b,
        restLen: Math.hypot(dx, dy, dz),
        compliance,
      });
    };

    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const i = idxOf(c, r);
        // Structural stretch constraints (physically scaled XPBD compliance for h = 1/240s)
        if (c < cols) addEdge(i, idxOf(c + 1, r), 1.2e-5);
        if (r < rows) addEdge(i, idxOf(c, r + 1), 1.2e-5);
        // Diagonal shear constraints
        if (c < cols && r < rows) {
          addEdge(i, idxOf(c + 1, r + 1), 2.6e-5);
          addEdge(idxOf(c + 1, r), idxOf(c, r + 1), 2.6e-5);
        }
        // Bending constraints (2-hop)
        if (c + 2 <= cols) addEdge(i, idxOf(c + 2, r), 8.0e-5);
        if (r + 2 <= rows) addEdge(i, idxOf(c, r + 2), 8.0e-5);

        if (c < cols && r < rows) {
          const a = idxOf(c, r);
          const b = idxOf(c + 1, r);
          const d = idxOf(c, r + 1);
          const e = idxOf(c + 1, r + 1);
          triList.push(a, d, b, b, d, e);
        }
      }
    }

    this.indices = new Uint32Array(triList);
  }

  reset(): void {
    this.positions.set(this.restPositions);
    this.prevPositions.set(this.restPositions);
    this.graspAnchors.clear();
    this.peakStrain = 0;
  }

  getState(): SoftBodyVertexState {
    return {
      positions: this.positions,
      restPositions: this.restPositions,
      indices: this.indices,
      peakStrain: this.peakStrain,
      activeGraspCount: this.graspAnchors.size,
      backend: this.backendName,
    };
  }

  step(dt: number, tools: SoftBodyToolContact[]): SoftBodyVertexState {
    const safeDt = Math.min(Math.max(dt, 1 / 120), 1 / 30);
    const substeps = 4;
    const h = safeDt / substeps;
    const damping = 0.94;
    const restRestoreStiffness = 0.012;

    // Manage forceps grasp vertex clusters cleanly
    const activeToolIds = new Set(tools.map((t) => t.id));
    for (const id of [...this.graspAnchors.keys()]) {
      if (!activeToolIds.has(id)) this.graspAnchors.delete(id);
    }

    for (const tool of tools) {
      if (tool.grasping) {
        if (!this.graspAnchors.has(tool.id)) {
          const captured: Array<{ idx: number; offset: Vec3 }> = [];
          const captureRadius = Math.max(tool.radius * 1.45, 0.055);
          for (let i = 0; i < this.vertexCount; i++) {
            if (this.invMass[i] === 0) continue;
            const vx = this.positions[i * 3];
            const vy = this.positions[i * 3 + 1];
            const vz = this.positions[i * 3 + 2];
            const dist = Math.hypot(vx - tool.position.x, vy - tool.position.y, vz - tool.position.z);
            if (dist <= captureRadius) {
              captured.push({
                idx: i,
                offset: { x: vx - tool.position.x, y: vy - tool.position.y, z: vz - tool.position.z },
              });
            }
          }
          if (captured.length > 0) {
            this.graspAnchors.set(tool.id, captured);
          }
        }
      } else {
        this.graspAnchors.delete(tool.id);
      }
    }

    for (let s = 0; s < substeps; s++) {
      // 1. Predict positions with velocity damping + elastic bedding restoration toward rest volume
      for (let i = 0; i < this.vertexCount; i++) {
        if (this.invMass[i] === 0) continue;
        const i3 = i * 3;
        const px = this.positions[i3];
        const py = this.positions[i3 + 1];
        const pz = this.positions[i3 + 2];

        const vx = (px - this.prevPositions[i3]) * damping;
        const vy = (py - this.prevPositions[i3 + 1]) * damping;
        const vz = (pz - this.prevPositions[i3 + 2]) * damping;

        this.prevPositions[i3] = px;
        this.prevPositions[i3 + 1] = py;
        this.prevPositions[i3 + 2] = pz;

        // Soft underlying parenchymal support pulls tissue smoothly back to rest contour
        const rx = this.restPositions[i3];
        const ry = this.restPositions[i3 + 1];
        const rz = this.restPositions[i3 + 2];

        this.positions[i3] = px + vx + (rx - px) * restRestoreStiffness;
        this.positions[i3 + 1] = py + vy + (ry - py) * restRestoreStiffness;
        this.positions[i3 + 2] = pz + vz + (rz - pz) * restRestoreStiffness;
      }

      // 2. Apply active forceps traction anchors & non-grasping tool palpation indentation
      for (const tool of tools) {
        const anchorCluster = this.graspAnchors.get(tool.id);
        if (anchorCluster && tool.grasping) {
          for (const a of anchorCluster) {
            const i3 = a.idx * 3;
            const targetX = tool.position.x + a.offset.x;
            const targetY = tool.position.y + a.offset.y;
            const targetZ = tool.position.z + a.offset.z;
            // Smooth compliant attachment avoids explosive impulses
            this.positions[i3] += (targetX - this.positions[i3]) * 0.65;
            this.positions[i3 + 1] += (targetY - this.positions[i3 + 1]) * 0.65;
            this.positions[i3 + 2] += (targetZ - this.positions[i3 + 2]) * 0.65;
          }
        } else {
          // Gentle spherical indentation during palpation/probing
          const rPush = Math.max(tool.radius, 0.032);
          for (let i = 0; i < this.vertexCount; i++) {
            if (this.invMass[i] === 0) continue;
            const i3 = i * 3;
            const dx = this.positions[i3] - tool.position.x;
            const dy = this.positions[i3 + 1] - tool.position.y;
            const dz = this.positions[i3 + 2] - tool.position.z;
            const d = Math.hypot(dx, dy, dz);
            if (d < rPush && d > 1e-5) {
              const push = (rPush - d) * 0.65;
              this.positions[i3] += (dx / d) * push;
              this.positions[i3 + 1] += (dy / d) * push;
              this.positions[i3 + 2] += (dz / d) * push;
            }
          }
        }
      }

      // 3. Solve XPBD distance/shear/bending constraints (2 Gauss-Seidel passes per substep for smooth dome propagation)
      const invH2 = 1 / (h * h);
      for (let iter = 0; iter < 2; iter++) {
        for (let c = 0; c < this.constraints.length; c++) {
          const con = this.constraints[c];
          const w1 = this.invMass[con.i];
          const w2 = this.invMass[con.j];
          const wSum = w1 + w2;
          if (wSum === 0) continue;

          const i3 = con.i * 3;
          const j3 = con.j * 3;
          const dx = this.positions[j3] - this.positions[i3];
          const dy = this.positions[j3 + 1] - this.positions[i3 + 1];
          const dz = this.positions[j3 + 2] - this.positions[i3 + 2];
          const len = Math.hypot(dx, dy, dz);
          if (len < 1e-6) continue;

          const err = len - con.restLen;
          const alphaTilde = con.compliance * invH2;
          const corr = err / (wSum + alphaTilde);
          const cx = (dx / len) * corr;
          const cy = (dy / len) * corr;
          const cz = (dz / len) * corr;

          if (w1 > 0) {
            this.positions[i3] += cx * w1;
            this.positions[i3 + 1] += cy * w1;
            this.positions[i3 + 2] += cz * w1;
          }
          if (w2 > 0) {
            this.positions[j3] -= cx * w2;
            this.positions[j3 + 1] -= cy * w2;
            this.positions[j3 + 2] -= cz * w2;
          }
        }
      }

      // 4. Hard displacement safety clamp against anatomical bed & NaN prevention
      for (let i = 0; i < this.vertexCount; i++) {
        if (this.invMass[i] === 0) continue;
        const i3 = i * 3;
        const rx = this.restPositions[i3];
        const ry = this.restPositions[i3 + 1];
        const rz = this.restPositions[i3 + 2];

        for (let k = 0; k < 3; k++) {
          if (!Number.isFinite(this.positions[i3 + k])) {
            this.positions[i3 + k] = this.restPositions[i3 + k];
          }
        }
        const dx = this.positions[i3] - rx;
        const dy = this.positions[i3 + 1] - ry;
        const dz = this.positions[i3 + 2] - rz;
        const disp = Math.hypot(dx, dy, dz);
        const maxDisp = 0.24;
        if (disp > maxDisp) {
          const scale = maxDisp / disp;
          this.positions[i3] = rx + dx * scale;
          this.positions[i3 + 1] = ry + dy * scale;
          this.positions[i3 + 2] = rz + dz * scale;
        }
        // Prevent penetrating below surgical baseplate
        if (this.positions[i3 + 1] < -0.075) {
          this.positions[i3 + 1] = -0.075;
        }
      }
    }

    // 5. Measure peak relative elongation strain across structural edges (0 = rest, 1.0 = 100% stretch)
    let maxStrain = 0;
    for (let c = 0; c < this.constraints.length; c++) {
      const con = this.constraints[c];
      if (con.compliance > 1.5e-5) continue; // measure structural edges
      const i3 = con.i * 3;
      const j3 = con.j * 3;
      const len = Math.hypot(
        this.positions[j3] - this.positions[i3],
        this.positions[j3 + 1] - this.positions[i3 + 1],
        this.positions[j3 + 2] - this.positions[i3 + 2]
      );
      const strain = Math.abs(len - con.restLen) / Math.max(con.restLen, 1e-4);
      if (strain > maxStrain) maxStrain = strain;
    }
    this.peakStrain = Math.min(maxStrain, 2.0);

    return this.getState();
  }
}
