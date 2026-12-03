import type { HandInteractionSnapshot, Vec3 } from '@astra/vision-engine';
import type { SessionAssessmentRecorder } from '../assessmentEngine';

export interface SutureBitePair {
  id: string;
  index: number;
  entryPos: Vec3;
  exitPos: Vec3;
  entryPierced: boolean;
  completed: boolean;
  rollAlignmentScore: number | null;
}

export interface NeedleManipulationState {
  bites: SutureBitePair[];
  activeBiteIndex: number;
  completedBites: number;
  totalBites: number;
  needleTipPos: Vec3;
  wristRollDeg: number;
  needleArmed: boolean;
  complete: boolean;
  statusMessage: string;
}

const PAD_Y = 0.022;
const RING_CAPTURE_M = 0.036;

/**
 * Module 7 (Basic Surgical Skills): Curved Needle Manipulation & Suture Arc Drill.
 * Guides students through 5 sequential entry -> wrist-supination arc -> exit needle passes
 * across a dermal incision seam, building progressive blue suture loops.
 */
export class NeedleManipulationEngine {
  private bites: SutureBitePair[] = [];
  private wristRollDeg = 0;
  private needleArmed = false;
  private needleTipPos: Vec3 = { x: 0, y: 0.08, z: 0 };
  private statusMessage =
    'Hold the curved needle driver with a pinch, enter yellow/green Entry Ring 1, rotate wrist to arc across the incision, and exit through Exit Ring 1.';

  constructor() {
    this.reset();
  }

  reset(): void {
    this.bites = Array.from({ length: 5 }, (_, i) => {
      const x = -0.18 + i * 0.09;
      return {
        id: `bite-${i + 1}`,
        index: i + 1,
        entryPos: { x, y: PAD_Y, z: 0.048 },
        exitPos: { x, y: PAD_Y, z: -0.048 },
        entryPierced: false,
        completed: false,
        rollAlignmentScore: null,
      };
    });
    this.wristRollDeg = 0;
    this.needleArmed = false;
    this.needleTipPos = { x: -0.18, y: 0.08, z: 0.06 };
    this.statusMessage =
      'Pinch-hold needle driver, pierce Entry Ring 1, supinate wrist across incision seam, and exit at Exit Ring 1.';
  }

  step(
    dominantHand: HandInteractionSnapshot,
    nowMs: number,
    recorder?: SessionAssessmentRecorder
  ): NeedleManipulationState {
    if (dominantHand.isFrozen) {
      this.needleArmed = false;
      this.statusMessage = 'Tracking paused — needle driver safely frozen.';
      return this.getState();
    }

    this.needleArmed = dominantHand.instrumentActionActive;
    this.wristRollDeg = Math.round((dominantHand.wristRollRad * 180) / Math.PI);
    this.needleTipPos = { ...dominantHand.worldPosition };

    const active = this.bites.find((b) => !b.completed);
    if (active && this.needleArmed) {
      const tip = dominantHand.worldPosition;
      const closeToPad = Math.abs(tip.y - PAD_Y) <= 0.085;

      if (closeToPad && !active.entryPierced) {
        const dEntry = Math.hypot(tip.x - active.entryPos.x, tip.z - active.entryPos.z);
        if (dEntry <= RING_CAPTURE_M) {
          active.entryPierced = true;
          this.statusMessage = `Entry Ring ${active.index} pierced — rotate wrist smoothly and drive tip through Exit Ring ${active.index}.`;
          recorder?.recordEvent(nowMs, 'grab', 'info', `Needle entered Entry Ring ${active.index}`, {
            hand: dominantHand.side,
            targetId: active.id,
          });
        }
      } else if (closeToPad && active.entryPierced) {
        const dExit = Math.hypot(tip.x - active.exitPos.x, tip.z - active.exitPos.z);
        if (dExit <= RING_CAPTURE_M) {
          active.completed = true;
          // Reward deliberate pronation/supination arc & tight spatial exit alignment
          const spatialAcc = Math.max(60, 100 - (dExit / RING_CAPTURE_M) * 35);
          const rollBonus = Math.abs(this.wristRollDeg) >= 12 ? 100 : 84;
          const combined = Math.round((0.7 * spatialAcc + 0.3 * rollBonus) * 10) / 10;
          active.rollAlignmentScore = combined;
          recorder?.recordAccuracySample(combined);
          recorder?.recordEvent(
            nowMs,
            'objective_complete',
            'success',
            `Completed curved suture pass ${active.index}/5 (${combined}% alignment)`,
            { hand: dominantHand.side, targetId: active.id }
          );
          this.statusMessage =
            active.index === this.bites.length
              ? 'All 5 interrupted suture passes completed cleanly!'
              : `Suture pass ${active.index}/5 seated! Proceed to Entry Ring ${active.index + 1}.`;
        }
      }
    }

    const done = this.bites.filter((b) => b.completed).length;
    recorder?.setCompletedObjectives(done, this.bites.length);
    return this.getState();
  }

  getState(): NeedleManipulationState {
    const completedBites = this.bites.filter((b) => b.completed).length;
    const activeBiteIndex = this.bites.findIndex((b) => !b.completed);
    return {
      bites: this.bites.map((b) => ({
        ...b,
        entryPos: { ...b.entryPos },
        exitPos: { ...b.exitPos },
      })),
      activeBiteIndex: activeBiteIndex === -1 ? this.bites.length : activeBiteIndex,
      completedBites,
      totalBites: this.bites.length,
      needleTipPos: { ...this.needleTipPos },
      wristRollDeg: this.wristRollDeg,
      needleArmed: this.needleArmed,
      complete: completedBites === this.bites.length,
      statusMessage: this.statusMessage,
    };
  }
}
