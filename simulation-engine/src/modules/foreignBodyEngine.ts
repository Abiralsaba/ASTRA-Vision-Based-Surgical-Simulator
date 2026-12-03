import type { HandInteractionSnapshot, HoverCandidate, Vec3 } from '@astra/vision-engine';
import type { SessionAssessmentRecorder } from '../assessmentEngine';

export interface ForeignFragment {
  id: string;
  label: string;
  material: 'metal' | 'glass' | 'bone';
  color: string;
  spawnPos: Vec3;
  position: Vec3;
  extracted: boolean;
  heldBy: 'left' | 'right' | null;
}

export interface ForeignBodyState {
  fragments: ForeignFragment[];
  corridorCenter: Vec3;
  corridorRadius: number;
  extractionTrayPos: Vec3;
  extractionTrayRadius: number;
  wallContacts: number;
  extractedCount: number;
  totalCount: number;
  complete: boolean;
  statusMessage: string;
}

function dist3(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function distXZ(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/**
 * Module 6 (Emergency & Trauma): Foreign Body Extraction Engine.
 * Students navigate alligator retrieval forceps into a deep trauma cavity,
 * pinch-lock deeply lodged fragments, withdraw vertically along the safe
 * narrow corridor without contacting mucosal walls, and deposit into the specimen basin.
 */
export class ForeignBodyExtractionEngine {
  private fragments: ForeignFragment[] = [];
  private readonly corridorCenter: Vec3 = { x: -0.1, y: 0.01, z: 0.0 };
  private readonly corridorRadius = 0.088;
  private readonly extractionTrayPos: Vec3 = { x: 0.24, y: 0.02, z: 0.0 };
  private readonly extractionTrayRadius = 0.095;
  private wallContacts = 0;
  private lastWallWarnMs = -1000;
  private statusMessage =
    'Guide retrieval forceps carefully down into the trauma cavity, pinch a fragment, and extract straight up before moving to the specimen basin.';

  constructor() {
    this.reset();
  }

  reset(): void {
    this.fragments = [
      {
        id: 'frag-metal',
        label: 'Metallic Shrapnel A',
        material: 'metal',
        color: '#94A3B8',
        spawnPos: { x: -0.125, y: -0.02, z: -0.032 },
        position: { x: -0.125, y: -0.02, z: -0.032 },
        extracted: false,
        heldBy: null,
      },
      {
        id: 'frag-glass',
        label: 'Glass Splinter B',
        material: 'glass',
        color: '#38BDF8',
        spawnPos: { x: -0.075, y: -0.025, z: 0.028 },
        position: { x: -0.075, y: -0.025, z: 0.028 },
        extracted: false,
        heldBy: null,
      },
      {
        id: 'frag-bone',
        label: 'Avulsed Cortical Fragment C',
        material: 'bone',
        color: '#FDE68A',
        spawnPos: { x: -0.105, y: -0.03, z: 0.036 },
        position: { x: -0.105, y: -0.03, z: 0.036 },
        extracted: false,
        heldBy: null,
      },
    ];
    this.wallContacts = 0;
    this.lastWallWarnMs = -1000;
    this.statusMessage =
      'Extract all 3 foreign fragments from the trauma cavity and release them into the emerald specimen basin.';
  }

  getHoverCandidates(cursorPos: Vec3, side: 'left' | 'right'): HoverCandidate[] {
    const captureRadius = 0.085;
    return this.fragments
      .filter((f) => !f.extracted)
      .map((f) => ({
        id: f.id,
        position: { ...f.position },
        distance: dist3(cursorPos, f.position),
        priority: 12,
        selectable: true,
        alreadyHeldByOtherHand: f.heldBy !== null && f.heldBy !== side,
      }))
      .filter((c) => c.distance <= captureRadius);
  }

  step(
    left: HandInteractionSnapshot,
    right: HandInteractionSnapshot,
    nowMs: number,
    recorder?: SessionAssessmentRecorder
  ): ForeignBodyState {
    const hands = [left, right];

    for (const hand of hands) {
      if (hand.isFrozen) continue;

      // Check narrow cavity wall collision whenever hand tip is below the rim (y < 0.045)
      const tip = hand.worldPosition;
      const dCavity = distXZ(tip, this.corridorCenter);
      if (tip.y < 0.045 && dCavity > this.corridorRadius * 0.72 && dCavity < this.corridorRadius + 0.065) {
        if (nowMs - this.lastWallWarnMs >= 700) {
          this.lastWallWarnMs = nowMs;
          this.wallContacts += 1;
          this.statusMessage = 'CAUTION: Forceps contacted trauma cavity wall — lift vertically before traversing!';
          recorder?.recordEvent(
            nowMs,
            'unintended_contact',
            'error',
            'Retrieval forceps contacted trauma cavity wall during extraction',
            { hand: hand.side }
          );
        }
      }

      if (hand.state === 'GRABBING' && hand.heldObjectId) {
        const frag = this.fragments.find((f) => f.id === hand.heldObjectId && !f.extracted);
        if (frag) {
          frag.heldBy = hand.side;
          this.statusMessage = `Secured ${frag.label} — lift smoothly above cavity rim and deposit in specimen basin.`;
          recorder?.recordEvent(nowMs, 'grab', 'info', `Grasped ${frag.label}`, {
            hand: hand.side,
            targetId: frag.id,
          });
        }
      }

      if (hand.heldObjectId) {
        const frag = this.fragments.find((f) => f.id === hand.heldObjectId && f.heldBy === hand.side);
        if (frag && !frag.extracted) {
          frag.position = {
            x: tip.x + hand.grabOffset.x,
            y: Math.max(-0.032, tip.y + hand.grabOffset.y),
            z: tip.z + hand.grabOffset.z,
          };
        }
      }

      if (hand.state === 'RELEASING') {
        const frag = this.fragments.find((f) => f.heldBy === hand.side);
        if (frag) {
          frag.heldBy = null;
          const dTray = distXZ(frag.position, this.extractionTrayPos);
          if (dTray <= this.extractionTrayRadius) {
            frag.extracted = true;
            const slotIdx = this.fragments.filter((f) => f.extracted).length - 1;
            frag.position = {
              x: this.extractionTrayPos.x + (slotIdx - 1) * 0.035,
              y: this.extractionTrayPos.y + 0.008,
              z: this.extractionTrayPos.z,
            };
            const acc = Math.max(60, 100 - (dTray / this.extractionTrayRadius) * 35);
            recorder?.recordAccuracySample(acc);
            recorder?.recordEvent(
              nowMs,
              'placement_success',
              'success',
              `Successfully extracted and deposited ${frag.label}`,
              { hand: hand.side, targetId: frag.id }
            );
            this.statusMessage = `Extracted ${frag.label} into specimen basin!`;
          } else {
            // Dropped back onto sterile field / cavity
            frag.position = { ...frag.spawnPos };
            this.statusMessage = `Dropped ${frag.label} outside specimen basin — re-grasp to extract.`;
            recorder?.recordEvent(nowMs, 'drop', 'warning', `Dropped ${frag.label} prior to specimen basin`, {
              hand: hand.side,
              targetId: frag.id,
            });
          }
        }
      }
    }

    const extractedCount = this.fragments.filter((f) => f.extracted).length;
    recorder?.setCompletedObjectives(extractedCount, this.fragments.length);
    return this.getState();
  }

  getState(): ForeignBodyState {
    const extractedCount = this.fragments.filter((f) => f.extracted).length;
    return {
      fragments: this.fragments.map((f) => ({ ...f, position: { ...f.position }, spawnPos: { ...f.spawnPos } })),
      corridorCenter: { ...this.corridorCenter },
      corridorRadius: this.corridorRadius,
      extractionTrayPos: { ...this.extractionTrayPos },
      extractionTrayRadius: this.extractionTrayRadius,
      wallContacts: this.wallContacts,
      extractedCount,
      totalCount: this.fragments.length,
      complete: extractedCount === this.fragments.length,
      statusMessage: this.statusMessage,
    };
  }
}
