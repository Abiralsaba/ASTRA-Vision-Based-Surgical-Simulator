import type { HandInteractionSnapshot, Vec3 } from '@astra/vision-engine';
import type { SessionAssessmentRecorder } from '../assessmentEngine';

export type CabgStage = 'stabilize' | 'clamp' | 'arteriotomy' | 'anastomosis' | 'complete';

export interface CabgTargetPoint {
  id: string;
  label: string;
  position: Vec3;
  completed: boolean;
}

export interface CabgBypassState {
  stage: CabgStage;
  stageIndex: number;
  stabilized: boolean;
  stabilizerTarget: Vec3;
  clamps: CabgTargetPoint[];
  arteriotomyPoints: CabgTargetPoint[];
  suturePoints: CabgTargetPoint[];
  perfusionPct: number;
  bpm: number;
  arrhythmiaFlash: boolean;
  meanDeviationMm: number;
  completedSteps: number;
  totalSteps: number;
  complete: boolean;
  statusMessage: string;
  recommendedInstrument: 'forceps' | 'scalpel' | 'needle_holder';
}

const SURFACE_Y = 0.028;
const CAPTURE_RADIUS_XZ = 0.044;

/**
 * Flagship Cardiovascular Operation: Off-Pump CABG (LIMA-to-LAD Coronary Artery Bypass Graft).
 * 4 sequential micro-surgical stages:
 *   1. Epicardial Stabilizer Placement over mid-LAD (reduces local systolic motion)
 *   2. Proximal & Distal Bulldog Micro-Clamp Isolation
 *   3. Precision Longitudinal LAD Arteriotomy (Micro-Scalpel)
 *   4. End-to-Side LIMA-to-LAD Circumferential Micro-Anastomosis (4 Prolene sutures -> restores flow)
 */
export class CabgBypassEngine {
  private stage: CabgStage = 'stabilize';
  private stabilized = false;
  private readonly stabilizerTarget: Vec3 = { x: 0.0, y: SURFACE_Y, z: 0.0 };
  private clamps: CabgTargetPoint[] = [];
  private arteriotomyPoints: CabgTargetPoint[] = [];
  private suturePoints: CabgTargetPoint[] = [];
  private perfusionPct = 22;
  private bpm = 72;
  private lastInjuryMs = -2000;
  private deviationsMm: number[] = [];
  private statusMessage = '';

  constructor() {
    this.reset();
  }

  reset(): void {
    this.stage = 'stabilize';
    this.stabilized = false;
    this.perfusionPct = 22;
    this.bpm = 72;
    this.lastInjuryMs = -2000;
    this.deviationsMm = [];

    this.clamps = [
      { id: 'clamp-prox', label: 'Proximal LAD Clamp', position: { x: 0.0, y: SURFACE_Y, z: -0.105 }, completed: false },
      { id: 'clamp-dist', label: 'Distal LAD Clamp', position: { x: 0.0, y: SURFACE_Y, z: 0.105 }, completed: false },
    ];

    this.arteriotomyPoints = [
      { id: 'art-1', label: 'Arteriotomy Entry', position: { x: 0.0, y: SURFACE_Y, z: -0.055 }, completed: false },
      { id: 'art-2', label: 'Mid-LAD Lumen', position: { x: 0.0, y: SURFACE_Y, z: 0.0 }, completed: false },
      { id: 'art-3', label: 'Arteriotomy Exit', position: { x: 0.0, y: SURFACE_Y, z: 0.055 }, completed: false },
    ];

    this.suturePoints = [
      { id: 'sut-heel', label: 'Heel Stitch (12 o-clock)', position: { x: 0.0, y: SURFACE_Y, z: -0.055 }, completed: false },
      { id: 'sut-left', label: 'Left Lateral Wall', position: { x: -0.032, y: SURFACE_Y, z: 0.0 }, completed: false },
      { id: 'sut-toe', label: 'Toe Stitch (6 o-clock)', position: { x: 0.0, y: SURFACE_Y, z: 0.055 }, completed: false },
      { id: 'sut-right', label: 'Right Lateral Wall', position: { x: 0.032, y: SURFACE_Y, z: 0.0 }, completed: false },
    ];

    this.statusMessage =
      'Stage 1/4: Position the epicardial stabilizer fork over the mid-LAD target window and pinch to lock stabilization.';
  }

  private countCompletedSteps(): number {
    return (
      (this.stabilized ? 1 : 0) +
      this.clamps.filter((c) => c.completed).length +
      this.arteriotomyPoints.filter((a) => a.completed).length +
      this.suturePoints.filter((s) => s.completed).length
    );
  }

  step(
    dominantHand: HandInteractionSnapshot,
    nowMs: number,
    recorder?: SessionAssessmentRecorder
  ): CabgBypassState {
    if (dominantHand.isFrozen) {
      this.statusMessage = 'Tracking paused — cardiac micro-instrument safely frozen & disarmed.';
      return this.getState(nowMs);
    }

    const tip = dominantHand.worldPosition;
    const engaged = dominantHand.instrumentActionActive;
    const nearSurface = Math.abs(tip.y - SURFACE_Y) <= 0.1;

    if (engaged && nearSurface) {
      // Stage 1: Epicardial Stabilizer Placement
      if (this.stage === 'stabilize') {
        const d = Math.hypot(tip.x - this.stabilizerTarget.x, tip.z - this.stabilizerTarget.z);
        if (d <= 0.055) {
          this.stabilized = true;
          this.stage = 'clamp';
          const acc = Math.max(70, 100 - (d / 0.055) * 28);
          recorder?.recordAccuracySample(acc);
          recorder?.recordEvent(
            nowMs,
            'objective_complete',
            'success',
            'Epicardial stabilizer locked over mid-LAD — systolic motion damped 85%',
            { hand: dominantHand.side, targetId: 'epicardial-stabilizer' }
          );
          this.statusMessage =
            'Stage 2/4: Place Bulldog micro-clamps onto Proximal and Distal LAD control rings.';
        }
      }
      // Stage 2: Proximal & Distal Bulldog Micro-Clamping
      else if (this.stage === 'clamp') {
        let hitAny = false;
        for (const clamp of this.clamps) {
          if (clamp.completed) continue;
          const d = Math.hypot(tip.x - clamp.position.x, tip.z - clamp.position.z);
          if (d <= CAPTURE_RADIUS_XZ) {
            clamp.completed = true;
            hitAny = true;
            const acc = Math.max(65, 100 - (d / CAPTURE_RADIUS_XZ) * 32);
            recorder?.recordAccuracySample(acc);
            recorder?.recordEvent(
              nowMs,
              'objective_complete',
              'success',
              `Applied ${clamp.label} cleanly`,
              { hand: dominantHand.side, targetId: clamp.id }
            );
          }
        }

        if (this.clamps.every((c) => c.completed)) {
          this.stage = 'arteriotomy';
          this.perfusionPct = 10; // Temporarily isolated during arteriotomy
          this.statusMessage =
            'Stage 3/4: Trace micro-scalpel longitudinally down the isolated LAD lumen (Entry → Mid → Exit).';
        } else if (!hitAny && Math.abs(tip.x) > 0.09) {
          this.triggerMyocardialWarning(nowMs, 'Clamp contacted surrounding myocardium outside LAD corridor!', dominantHand.side, recorder);
        }
      }
      // Stage 3: Precision Longitudinal LAD Arteriotomy
      else if (this.stage === 'arteriotomy') {
        const lateralMm = Math.round(Math.abs(tip.x) * 1000 * 10) / 10;
        this.deviationsMm.push(lateralMm);
        recorder?.recordPathDeviationMm(lateralMm);

        if (lateralMm > 24) {
          this.triggerMyocardialWarning(
            nowMs,
            `Arteriotomy drifted ${lateralMm} mm off LAD axis — myocardial hemorrhage risk!`,
            dominantHand.side,
            recorder
          );
        } else {
          const nextPt = this.arteriotomyPoints.find((p) => !p.completed);
          if (nextPt) {
            const d = Math.hypot(tip.x - nextPt.position.x, tip.z - nextPt.position.z);
            if (d <= CAPTURE_RADIUS_XZ) {
              nextPt.completed = true;
              const acc = Math.max(55, 100 - lateralMm * 2.2);
              recorder?.recordAccuracySample(acc);
              recorder?.recordEvent(
                nowMs,
                'objective_complete',
                'success',
                `Incised ${nextPt.label} (${lateralMm} mm lateral dev)`,
                { hand: dominantHand.side, targetId: nextPt.id }
              );
            }
          }
          if (this.arteriotomyPoints.every((p) => p.completed)) {
            this.stage = 'anastomosis';
            this.statusMessage =
              'Stage 4/4: Mobilized LIMA graft positioned — place 4 circumferential 7-0 Prolene sutures (Heel, Left, Toe, Right).';
          }
        }
      }
      // Stage 4: End-to-Side LIMA-to-LAD Micro-Anastomosis
      else if (this.stage === 'anastomosis') {
        const nextStitch = this.suturePoints.find((s) => !s.completed);
        if (nextStitch) {
          const d = Math.hypot(tip.x - nextStitch.position.x, tip.z - nextStitch.position.z);
          if (d <= CAPTURE_RADIUS_XZ) {
            nextStitch.completed = true;
            const rollBonus = Math.abs(dominantHand.wristRollRad) >= 0.15 ? 100 : 86;
            const spatialAcc = Math.max(60, 100 - (d / CAPTURE_RADIUS_XZ) * 30);
            const acc = Math.round((0.72 * spatialAcc + 0.28 * rollBonus) * 10) / 10;
            recorder?.recordAccuracySample(acc);
            recorder?.recordEvent(
              nowMs,
              'objective_complete',
              'success',
              `Secured LIMA-LAD ${nextStitch.label} (${acc}% precision)`,
              { hand: dominantHand.side, targetId: nextStitch.id }
            );
            const doneSuts = this.suturePoints.filter((s) => s.completed).length;
            this.perfusionPct = 15 + doneSuts * 14;
          }
        }

        if (this.suturePoints.every((s) => s.completed)) {
          this.stage = 'complete';
          this.perfusionPct = 96; // Clamps released -> revascularized distal LAD flow!
          this.statusMessage =
            'CABG LIMA-to-LAD Bypass Complete! Clamps released — distal LAD coronary flow restored to 96%.';
        }
      }
    }

    recorder?.setCompletedObjectives(this.countCompletedSteps(), 10);
    return this.getState(nowMs);
  }

  private triggerMyocardialWarning(
    nowMs: number,
    msg: string,
    hand: 'left' | 'right',
    recorder?: SessionAssessmentRecorder
  ): void {
    if (nowMs - this.lastInjuryMs < 850) return;
    this.lastInjuryMs = nowMs;
    this.statusMessage = `WARNING: ${msg}`;
    recorder?.recordEvent(nowMs, 'unintended_contact', 'error', msg, { hand });
  }

  getState(nowMs = 0): CabgBypassState {
    const stageOrder: CabgStage[] = ['stabilize', 'clamp', 'arteriotomy', 'anastomosis', 'complete'];
    const meanDeviationMm =
      this.deviationsMm.length > 0
        ? Math.round((this.deviationsMm.reduce((a, b) => a + b, 0) / this.deviationsMm.length) * 10) / 10
        : 0;
    const recommendedInstrument: CabgBypassState['recommendedInstrument'] =
      this.stage === 'arteriotomy'
        ? 'scalpel'
        : this.stage === 'anastomosis'
          ? 'needle_holder'
          : 'forceps';

    return {
      stage: this.stage,
      stageIndex: stageOrder.indexOf(this.stage),
      stabilized: this.stabilized,
      stabilizerTarget: { ...this.stabilizerTarget },
      clamps: this.clamps.map((c) => ({ ...c, position: { ...c.position } })),
      arteriotomyPoints: this.arteriotomyPoints.map((a) => ({ ...a, position: { ...a.position } })),
      suturePoints: this.suturePoints.map((s) => ({ ...s, position: { ...s.position } })),
      perfusionPct: this.perfusionPct,
      bpm: this.bpm,
      arrhythmiaFlash: nowMs > 0 && nowMs - this.lastInjuryMs < 900,
      meanDeviationMm,
      completedSteps: this.countCompletedSteps(),
      totalSteps: 10,
      complete: this.stage === 'complete',
      statusMessage: this.statusMessage,
      recommendedInstrument,
    };
  }
}
