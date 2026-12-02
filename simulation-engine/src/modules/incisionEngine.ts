import type { HandInteractionSnapshot, Vec3 } from '@astra/vision-engine';
import type { SessionAssessmentRecorder } from '../assessmentEngine';

export interface IncisionCheckpoint {
  id: string;
  index: number;
  position: Vec3;
  reached: boolean;
  deviationMm: number | null;
}

export interface VascularDangerZone {
  id: string;
  label: string;
  position: Vec3;
  radius: number;
  breached: boolean;
}

export interface IncisionTracePoint {
  position: Vec3;
  deviationMm: number;
  inBounds: boolean;
}

export interface IncisionTrainerState {
  checkpoints: IncisionCheckpoint[];
  dangerZones: VascularDangerZone[];
  trace: IncisionTracePoint[];
  completedCheckpoints: number;
  totalCheckpoints: number;
  meanDeviationMm: number;
  maxDeviationMm: number;
  bladeEngaged: boolean;
  surfaceContact: boolean;
  complete: boolean;
  statusMessage: string;
}

const SURFACE_Y = 0.022;
const CONTACT_TOLERANCE_Y = 0.085;
const CHECKPOINT_CAPTURE_M = 0.038;
const SAFE_CORRIDOR_MM = 12.0;

/**
 * Module 3: Incision Precision Trainer deterministic engine.
 * Requires deliberate scalpel action activation (pinch-engage) while tracing
 * a curvilinear anatomical path across a synthetic tissue pad without touching
 * flanking superficial vessel danger zones.
 */
export class IncisionPrecisionEngine {
  private checkpoints: IncisionCheckpoint[] = [];
  private dangerZones: VascularDangerZone[] = [];
  private trace: IncisionTracePoint[] = [];
  private deviationsMm: number[] = [];
  private lastBreachMs = -1000;
  private bladeEngaged = false;
  private surfaceContact = false;
  private statusMessage = 'Position scalpel over green Checkpoint 1 and pinch-hold to engage cutting blade.';

  constructor() {
    this.reset();
  }

  reset(): void {
    // 10 sequential checkpoints along a gentle curvilinear anatomical incision path
    const total = 10;
    this.checkpoints = Array.from({ length: total }, (_, idx) => {
      const t = idx / (total - 1);
      const x = -0.24 + t * 0.48;
      const z = Math.sin(t * Math.PI * 1.4 - 0.35) * 0.065;
      return {
        id: `cp-${idx + 1}`,
        index: idx + 1,
        position: { x, y: SURFACE_Y, z },
        reached: false,
        deviationMm: null,
      };
    });

    // Flanking superficial vascular no-cut danger zones
    this.dangerZones = [
      { id: 'vessel-1', label: 'Superficial Epigastric Branch A', position: { x: -0.11, y: SURFACE_Y, z: 0.115 }, radius: 0.042, breached: false },
      { id: 'vessel-2', label: 'Perforator Artery B', position: { x: 0.04, y: SURFACE_Y, z: -0.11 }, radius: 0.042, breached: false },
      { id: 'vessel-3', label: 'Lateral Venous Plexus C', position: { x: 0.16, y: SURFACE_Y, z: 0.115 }, radius: 0.042, breached: false },
    ];

    this.trace = [];
    this.deviationsMm = [];
    this.lastBreachMs = -1000;
    this.bladeEngaged = false;
    this.surfaceContact = false;
    this.statusMessage = 'Hover over green Entry Marker 1, pinch-hold to arm scalpel, and trace steadily to Marker 10.';
  }

  /**
   * Computes closest point distance in millimeters from tip XZ to the ideal incision curve.
   */
  computeLateralDeviationMm(pos: Vec3): number {
    let bestDist = Infinity;
    for (let i = 0; i < this.checkpoints.length - 1; i++) {
      const a = this.checkpoints[i].position;
      const b = this.checkpoints[i + 1].position;
      const vx = b.x - a.x;
      const vz = b.z - a.z;
      const lenSq = Math.max(vx * vx + vz * vz, 1e-8);
      const t = Math.max(0, Math.min(1, ((pos.x - a.x) * vx + (pos.z - a.z) * vz) / lenSq));
      const cx = a.x + t * vx;
      const cz = a.z + t * vz;
      const d = Math.hypot(pos.x - cx, pos.z - cz);
      if (d < bestDist) bestDist = d;
    }
    return Math.round(bestDist * 1000 * 10) / 10;
  }

  step(
    dominantHand: HandInteractionSnapshot,
    nowMs: number,
    recorder?: SessionAssessmentRecorder
  ): IncisionTrainerState {
    if (dominantHand.isFrozen) {
      this.bladeEngaged = false;
      this.statusMessage = 'Tracking paused — scalpel safely disarmed.';
      return this.getState();
    }

    const tip = dominantHand.worldPosition;
    // Map vertical workspace position cleanly onto dermal contact slab
    const heightAbovePad = Math.abs(tip.y - SURFACE_Y);
    this.surfaceContact = heightAbovePad <= CONTACT_TOLERANCE_Y;
    this.bladeEngaged = dominantHand.instrumentActionActive && this.surfaceContact;

    if (this.bladeEngaged) {
      const devMm = this.computeLateralDeviationMm(tip);
      this.deviationsMm.push(devMm);
      recorder?.recordPathDeviationMm(devMm);

      const inBounds = devMm <= SAFE_CORRIDOR_MM;
      const last = this.trace[this.trace.length - 1];
      if (!last || Math.hypot(tip.x - last.position.x, tip.z - last.position.z) >= 0.006) {
        if (this.trace.length < 400) {
          this.trace.push({
            position: { x: tip.x, y: SURFACE_Y + 0.002, z: tip.z },
            deviationMm: devMm,
            inBounds,
          });
        }
      }

      // Check vascular danger zones
      for (const dz of this.dangerZones) {
        const d = Math.hypot(tip.x - dz.position.x, tip.z - dz.position.z);
        if (d <= dz.radius) {
          dz.breached = true;
          if (nowMs - this.lastBreachMs >= 650) {
            this.lastBreachMs = nowMs;
            this.statusMessage = `WARNING: Unintended contact with ${dz.label}!`;
            recorder?.recordEvent(
              nowMs,
              'unintended_contact',
              'error',
              `Scalpel contacted vascular danger zone (${dz.label})`,
              { hand: dominantHand.side, targetId: dz.id }
            );
          }
        }
      }

      // Advance sequential or nearby checkpoint progression
      const nextUnreachedIdx = this.checkpoints.findIndex((c) => !c.reached);
      if (nextUnreachedIdx !== -1) {
        // Allow hitting the immediate next checkpoint (or catching next+1 if sweeping fast)
        const windowEnd = Math.min(this.checkpoints.length, nextUnreachedIdx + 2);
        for (let idx = nextUnreachedIdx; idx < windowEnd; idx++) {
          const cp = this.checkpoints[idx];
          const d = Math.hypot(tip.x - cp.position.x, tip.z - cp.position.z);
          if (d <= CHECKPOINT_CAPTURE_M) {
            cp.reached = true;
            cp.deviationMm = devMm;
            const acc = Math.max(25, Math.min(100, 100 - devMm * 4.2));
            recorder?.recordAccuracySample(acc);
            recorder?.recordEvent(
              nowMs,
              'objective_complete',
              'success',
              `Incision checkpoint ${cp.index}/${this.checkpoints.length} (${devMm} mm deviation)`,
              { hand: dominantHand.side, targetId: cp.id, data: { deviationMm: devMm } }
            );
            this.statusMessage =
              cp.index === this.checkpoints.length
                ? 'Incision path completed! Open hand to safely disarm scalpel.'
                : `Checkpoint ${cp.index}/${this.checkpoints.length} cleared (${devMm} mm dev).`;
            break;
          }
        }
      }
    } else if (dominantHand.instrumentActionActive && !this.surfaceContact) {
      this.statusMessage = 'Lower hand slightly to contact dermal tissue surface while pinching.';
    }

    const doneCount = this.checkpoints.filter((c) => c.reached).length;
    recorder?.setCompletedObjectives(doneCount, this.checkpoints.length);
    return this.getState();
  }

  getState(): IncisionTrainerState {
    const completedCheckpoints = this.checkpoints.filter((c) => c.reached).length;
    const meanDeviationMm =
      this.deviationsMm.length > 0
        ? Math.round((this.deviationsMm.reduce((a, b) => a + b, 0) / this.deviationsMm.length) * 10) / 10
        : 0;
    const maxDeviationMm =
      this.deviationsMm.length > 0 ? Math.round(Math.max(...this.deviationsMm) * 10) / 10 : 0;

    return {
      checkpoints: this.checkpoints.map((c) => ({ ...c, position: { ...c.position } })),
      dangerZones: this.dangerZones.map((d) => ({ ...d, position: { ...d.position } })),
      trace: [...this.trace],
      completedCheckpoints,
      totalCheckpoints: this.checkpoints.length,
      meanDeviationMm,
      maxDeviationMm,
      bladeEngaged: this.bladeEngaged,
      surfaceContact: this.surfaceContact,
      complete: completedCheckpoints === this.checkpoints.length,
      statusMessage: this.statusMessage,
    };
  }
}
