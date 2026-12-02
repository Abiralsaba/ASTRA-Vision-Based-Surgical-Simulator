import type { HandInteractionSnapshot, Vec3 } from '@astra/vision-engine';
import type { SessionAssessmentRecorder } from '../assessmentEngine';
import {
  SoftTissueXPBDMesh,
  type SoftBodySolverAdapter,
  type SoftBodyToolContact,
  type SoftBodyVertexState,
} from '../xpbdSoftBody';

export interface RetractionTarget {
  id: string;
  label: string;
  position: Vec3;
  exposedProgress: number; // 0 -> 1
  completed: boolean;
}

export interface DeformableTissueModuleState {
  mesh: SoftBodyVertexState;
  targets: RetractionTarget[];
  peakStrainPct: number;
  strainLevel: 'safe' | 'caution' | 'critical';
  completedTargets: number;
  totalTargets: number;
  complete: boolean;
  statusMessage: string;
}

const STRAIN_CAUTION = 0.48;
const STRAIN_CRITICAL = 0.78;

/**
 * Module 5: Deformable Tissue Interaction engine powered by SoftBodySolverAdapter
 * (in-browser XPBD soft-body solver by default, or optional native SofaPython3 FEM WebSocket).
 */
export class DeformableTissueEngine {
  readonly solver: SoftBodySolverAdapter;
  private targets: RetractionTarget[] = [];
  private lastStrainWarnMs = -1000;
  private statusMessage =
    'Gently palpate the tissue, then pinch and lift above each glowing deep marker while keeping strain < 75%.';

  constructor(solver?: SoftBodySolverAdapter) {
    this.solver = solver ?? new SoftTissueXPBDMesh(20, 16, 0.68, 0.52);
    this.reset();
  }

  reset(): void {
    this.solver.reset();
    this.targets = [
      { id: 'lesion-1', label: 'Sub-Cortical Marker A', position: { x: -0.15, y: -0.025, z: -0.05 }, exposedProgress: 0, completed: false },
      { id: 'lesion-2', label: 'Deep Vascular Window B', position: { x: 0.0, y: -0.025, z: 0.06 }, exposedProgress: 0, completed: false },
      { id: 'lesion-3', label: 'Lateral Parenchymal Target C', position: { x: 0.15, y: -0.025, z: -0.04 }, exposedProgress: 0, completed: false },
    ];
    this.lastStrainWarnMs = -1000;
    this.statusMessage = 'Grasp and gently elevate tissue over each deep target without exceeding safe strain.';
  }

  step(
    left: HandInteractionSnapshot,
    right: HandInteractionSnapshot,
    dt: number,
    nowMs: number,
    recorder?: SessionAssessmentRecorder
  ): DeformableTissueModuleState {
    const tools: SoftBodyToolContact[] = [];

    if (!left.isFrozen) {
      tools.push({
        id: 'left-forceps',
        position: { ...left.worldPosition },
        radius: 0.045,
        grasping: left.instrumentActionActive,
      });
    }
    if (!right.isFrozen) {
      tools.push({
        id: 'right-forceps',
        position: { ...right.worldPosition },
        radius: 0.045,
        grasping: right.instrumentActionActive,
      });
    }

    const meshState = this.solver.step(dt, tools);
    const strain = meshState.peakStrain;
    const strainLevel: DeformableTissueModuleState['strainLevel'] =
      strain >= STRAIN_CRITICAL ? 'critical' : strain >= STRAIN_CAUTION ? 'caution' : 'safe';

    if (strainLevel === 'critical' && nowMs - this.lastStrainWarnMs >= 900) {
      this.lastStrainWarnMs = nowMs;
      this.statusMessage = `OVER-TRACTION WARNING: Peak strain ${Math.round(strain * 100)}% exceeds safe limit!`;
      recorder?.recordEvent(
        nowMs,
        'strain_warning',
        'error',
        `Excessive soft-tissue traction strain (${Math.round(strain * 100)}%)`
      );
    }

    // Evaluate target exposure: check average upward lift / displacement of vertices above each deep target
    const pos = meshState.positions;
    const rest = meshState.restPositions;
    const vCount = pos.length / 3;

    for (const tgt of this.targets) {
      if (tgt.completed) continue;
      let maxLift = 0;
      for (let i = 0; i < vCount; i++) {
        const i3 = i * 3;
        const dRestXZ = Math.hypot(rest[i3] - tgt.position.x, rest[i3 + 2] - tgt.position.z);
        if (dRestXZ <= 0.095) {
          const disp = Math.hypot(pos[i3] - rest[i3], pos[i3 + 1] - rest[i3 + 1], pos[i3 + 2] - rest[i3 + 2]);
          if (disp > maxLift) maxLift = disp;
        }
      }

      if (maxLift >= 0.042 && strainLevel !== 'critical') {
        tgt.exposedProgress = Math.min(1, tgt.exposedProgress + dt * 1.15);
        if (tgt.exposedProgress >= 1) {
          tgt.completed = true;
          const acc = Math.max(65, Math.min(100, 100 - Math.max(0, strain - 0.35) * 60));
          recorder?.recordAccuracySample(acc);
          recorder?.recordEvent(
            nowMs,
            'objective_complete',
            'success',
            `Safely exposed ${tgt.label} (peak strain ${Math.round(strain * 100)}%)`,
            { targetId: tgt.id }
          );
          this.statusMessage = `Safely retracted & exposed ${tgt.label}!`;
        }
      } else {
        tgt.exposedProgress = Math.max(0, tgt.exposedProgress - dt * 0.25);
      }
    }

    const doneCount = this.targets.filter((t) => t.completed).length;
    recorder?.setCompletedObjectives(doneCount, this.targets.length);
    return this.getState(meshState);
  }

  getState(meshState?: SoftBodyVertexState): DeformableTissueModuleState {
    const mesh = meshState ?? this.solver.getState();
    const peakStrainPct = Math.round(mesh.peakStrain * 100);
    const strainLevel: DeformableTissueModuleState['strainLevel'] =
      mesh.peakStrain >= STRAIN_CRITICAL
        ? 'critical'
        : mesh.peakStrain >= STRAIN_CAUTION
          ? 'caution'
          : 'safe';
    const completedTargets = this.targets.filter((t) => t.completed).length;

    return {
      mesh,
      targets: this.targets.map((t) => ({ ...t, position: { ...t.position } })),
      peakStrainPct,
      strainLevel,
      completedTargets,
      totalTargets: this.targets.length,
      complete: completedTargets === this.targets.length,
      statusMessage: this.statusMessage,
    };
  }
}
