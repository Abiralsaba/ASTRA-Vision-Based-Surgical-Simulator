import type { HandInteractionSnapshot, HoverCandidate, SurgicalInstrumentType, Vec3 } from '@astra/vision-engine';
import type { SessionAssessmentRecorder } from '../assessmentEngine';

export interface PickPlaceItem {
  id: string;
  name: string;
  instrumentType: SurgicalInstrumentType;
  targetZoneId: string;
  color: string;
  spawnPos: Vec3;
  position: Vec3;
  rotationY: number;
  placed: boolean;
  heldBy: 'left' | 'right' | null;
  placementErrorMm: number | null;
}

export interface PickPlaceZone {
  id: string;
  label: string;
  expectedItemId: string;
  color: string;
  position: Vec3;
  radius: number;
  occupied: boolean;
}

export interface PickPlaceState {
  items: PickPlaceItem[];
  zones: PickPlaceZone[];
  completedCount: number;
  totalCount: number;
  complete: boolean;
  lastMessage: string;
}

function dist3(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function distXZ(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/**
 * Module 1: Instrument Pick & Place deterministic simulation engine.
 */
export class InstrumentPickPlaceEngine {
  private items: PickPlaceItem[] = [];
  private zones: PickPlaceZone[] = [];
  private lastMessage = 'Move your hand over an instrument and pinch to grab it.';

  constructor() {
    this.reset();
  }

  reset(): void {
    this.zones = [
      { id: 'zone-forceps', label: 'Forceps Bay', expectedItemId: 'inst-forceps', color: '#00E5FF', position: { x: 0.22, y: 0.01, z: -0.15 }, radius: 0.075, occupied: false },
      { id: 'zone-scalpel', label: 'Scalpel Bay', expectedItemId: 'inst-scalpel', color: '#10B981', position: { x: 0.22, y: 0.01, z: -0.05 }, radius: 0.075, occupied: false },
      { id: 'zone-scissors', label: 'Scissors Bay', expectedItemId: 'inst-scissors', color: '#38BDF8', position: { x: 0.22, y: 0.01, z: 0.05 }, radius: 0.075, occupied: false },
      { id: 'zone-needle', label: 'Needle Driver Bay', expectedItemId: 'inst-needle', color: '#A78BFA', position: { x: 0.22, y: 0.01, z: 0.15 }, radius: 0.075, occupied: false },
    ];

    this.items = [
      { id: 'inst-forceps', name: 'Adson Forceps', instrumentType: 'forceps', targetZoneId: 'zone-forceps', color: '#00E5FF', spawnPos: { x: -0.24, y: 0.025, z: -0.15 }, position: { x: -0.24, y: 0.025, z: -0.15 }, rotationY: 0, placed: false, heldBy: null, placementErrorMm: null },
      { id: 'inst-scalpel', name: 'No. 15 Scalpel', instrumentType: 'scalpel', targetZoneId: 'zone-scalpel', color: '#10B981', spawnPos: { x: -0.24, y: 0.025, z: -0.05 }, position: { x: -0.24, y: 0.025, z: -0.05 }, rotationY: 0, placed: false, heldBy: null, placementErrorMm: null },
      { id: 'inst-scissors', name: 'Metzenbaum Scissors', instrumentType: 'scissors', targetZoneId: 'zone-scissors', color: '#38BDF8', spawnPos: { x: -0.24, y: 0.025, z: 0.05 }, position: { x: -0.24, y: 0.025, z: 0.05 }, rotationY: 0, placed: false, heldBy: null, placementErrorMm: null },
      { id: 'inst-needle', name: 'Mayo-Hegar Driver', instrumentType: 'needle_holder', targetZoneId: 'zone-needle', color: '#A78BFA', spawnPos: { x: -0.24, y: 0.025, z: 0.15 }, position: { x: -0.24, y: 0.025, z: 0.15 }, rotationY: 0, placed: false, heldBy: null, placementErrorMm: null },
    ];
    this.lastMessage = 'Select and transfer all 4 instruments to their color-coded sterile bays.';
  }

  getHoverCandidates(cursorPos: Vec3, side: 'left' | 'right'): HoverCandidate[] {
    const captureRadius = 0.095;
    const candidates: HoverCandidate[] = [];
    for (const item of this.items) {
      if (item.placed) continue;
      const d = dist3(cursorPos, item.position);
      if (d <= captureRadius) {
        candidates.push({
          id: item.id,
          position: { ...item.position },
          distance: d,
          priority: 10,
          selectable: true,
          alreadyHeldByOtherHand: item.heldBy !== null && item.heldBy !== side,
        });
      }
    }
    return candidates;
  }

  step(
    left: HandInteractionSnapshot,
    right: HandInteractionSnapshot,
    nowMs: number,
    recorder?: SessionAssessmentRecorder
  ): PickPlaceState {
    const hands: HandInteractionSnapshot[] = [left, right];

    for (const hand of hands) {
      // Handle newly locked grab
      if (hand.state === 'GRABBING' && hand.heldObjectId) {
        const item = this.items.find((it) => it.id === hand.heldObjectId);
        if (item && !item.placed) {
          item.heldBy = hand.side;
          this.lastMessage = `Holding ${item.name} — move smoothly to its glowing bay.`;
          recorder?.recordEvent(nowMs, 'grab', 'info', `Grabbed ${item.name}`, {
            hand: hand.side,
            targetId: item.id,
          });
        }
      }

      // Move held item strictly with grab offset preserved (frozen if tracking lost)
      if (hand.heldObjectId && !hand.isFrozen) {
        const item = this.items.find((it) => it.id === hand.heldObjectId);
        if (item && item.heldBy === hand.side && !item.placed) {
          item.position = {
            x: hand.worldPosition.x + hand.grabOffset.x,
            y: Math.max(0.025, hand.worldPosition.y + hand.grabOffset.y),
            z: hand.worldPosition.z + hand.grabOffset.z,
          };
          item.rotationY = hand.wristRollRad * 0.65;
        }
      }

      // Handle intentional release
      if (hand.state === 'RELEASING') {
        const item = this.items.find((it) => it.heldBy === hand.side);
        if (item) {
          item.heldBy = null;
          const targetZone = this.zones.find((z) => z.id === item.targetZoneId);
          const wrongZone = this.zones.find(
            (z) => z.id !== item.targetZoneId && distXZ(item.position, z.position) <= z.radius
          );

          if (targetZone && distXZ(item.position, targetZone.position) <= targetZone.radius) {
            const errMeters = distXZ(item.position, targetZone.position);
            const errMm = Math.round(errMeters * 1000 * 10) / 10;
            const accuracyPct = Math.max(40, Math.min(100, 100 - (errMeters / targetZone.radius) * 45));
            item.placed = true;
            item.placementErrorMm = errMm;
            item.position = { x: targetZone.position.x, y: 0.024, z: targetZone.position.z };
            item.rotationY = 0;
            targetZone.occupied = true;
            this.lastMessage = `Seated ${item.name} cleanly (${errMm} mm offset).`;
            recorder?.recordAccuracySample(accuracyPct);
            recorder?.recordEvent(nowMs, 'placement_success', 'success', `Placed ${item.name} (${errMm} mm)`, {
              hand: hand.side,
              targetId: targetZone.id,
              data: { errorMm: errMm },
            });
          } else if (wrongZone) {
            item.position = { ...item.spawnPos };
            item.rotationY = 0;
            this.lastMessage = `Incorrect bay (${wrongZone.label}) — ${item.name} returned to rack.`;
            recorder?.recordAccuracySample(35);
            recorder?.recordEvent(
              nowMs,
              'placement_error',
              'warning',
              `Placed ${item.name} into wrong bay ${wrongZone.label}`,
              { hand: hand.side, targetId: wrongZone.id }
            );
          } else {
            // Dropped outside designated bays
            item.position = { x: item.position.x, y: 0.025, z: item.position.z };
            this.lastMessage = `${item.name} dropped outside target bay — re-grasp and align over its bay.`;
            recorder?.recordEvent(nowMs, 'drop', 'warning', `Dropped ${item.name} outside target bay`, {
              hand: hand.side,
              targetId: item.id,
            });
          }
        }
      }
    }

    const completedCount = this.items.filter((i) => i.placed).length;
    recorder?.setCompletedObjectives(completedCount, this.items.length);

    return this.getState();
  }

  getState(): PickPlaceState {
    const completedCount = this.items.filter((i) => i.placed).length;
    return {
      items: this.items.map((i) => ({ ...i, position: { ...i.position }, spawnPos: { ...i.spawnPos } })),
      zones: this.zones.map((z) => ({ ...z, position: { ...z.position } })),
      completedCount,
      totalCount: this.items.length,
      complete: completedCount === this.items.length,
      lastMessage: this.lastMessage,
    };
  }
}
