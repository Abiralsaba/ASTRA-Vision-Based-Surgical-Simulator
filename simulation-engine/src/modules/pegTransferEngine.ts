import type { Handedness, Vec3 } from '@astra/vision-engine';
import type { SessionAssessmentRecorder } from '../assessmentEngine';
import type { FulcrumPoseResult } from '../fulcrumKinematics';

export interface PegSpec {
  id: string;
  index: number;
  side: 'source' | 'target';
  position: Vec3;
}

export interface TransferRing {
  id: string;
  label: string;
  color: string;
  position: Vec3;
  pegId: string | null;
  owner: Handedness | null;
  pendingReceiver: Handedness | null;
  transferred: boolean;
  handedOffMidAir: boolean;
  offset: Vec3;
}

export interface PegTransferState {
  pegs: PegSpec[];
  rings: TransferRing[];
  completedTransfers: number;
  midAirHandoffs: number;
  droppedCount: number;
  totalRings: number;
  complete: boolean;
  statusMessage: string;
}

const CAPTURE_RADIUS = 0.048;
const PEG_SEAT_RADIUS_XZ = 0.036;
const PEG_SEAT_HEIGHT_MAX = 0.085;
const JAW_CLOSE_THRESHOLD = 0.28;
const JAW_RELEASE_THRESHOLD = 0.62;
const BOARD_Y = 0.014;

function dist3(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function distXZ(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/**
 * Module 2: Laparoscopic Peg Transfer deterministic engine.
 * Implements edge-triggered jaw capture, offset preservation, hysteresis release,
 * and armed mid-air bimanual handoff between Left and Right trocar graspers.
 */
export class LaparoscopicPegTransferEngine {
  private pegs: PegSpec[] = [];
  private rings: TransferRing[] = [];
  private prevJaw: Record<Handedness, number> = { left: 1, right: 1 };
  private midAirHandoffs = 0;
  private droppedCount = 0;
  private statusMessage = 'Grasp a ring from a left source peg, hand off mid-air to right grasper, and seat on a right peg.';

  constructor() {
    this.reset();
  }

  reset(): void {
    const sourceCoords: Array<[number, number]> = [
      [-0.145, -0.085],
      [-0.075, -0.085],
      [-0.145, 0.0],
      [-0.075, 0.0],
      [-0.145, 0.085],
      [-0.075, 0.085],
    ];
    const targetCoords: Array<[number, number]> = sourceCoords.map(([x, z]) => [-x, z]);
    const colors = ['#00E5FF', '#14B8A6', '#38BDF8', '#10B981', '#F59E0B', '#A78BFA'];

    this.pegs = [
      ...sourceCoords.map(([x, z], idx) => ({
        id: `src-${idx + 1}`,
        index: idx + 1,
        side: 'source' as const,
        position: { x, y: BOARD_Y, z },
      })),
      ...targetCoords.map(([x, z], idx) => ({
        id: `tgt-${idx + 1}`,
        index: idx + 1,
        side: 'target' as const,
        position: { x, y: BOARD_Y, z },
      })),
    ];

    this.rings = sourceCoords.map(([x, z], idx) => ({
      id: `ring-${idx + 1}`,
      label: `R${idx + 1}`,
      color: colors[idx % colors.length],
      position: { x, y: BOARD_Y + 0.012, z },
      pegId: `src-${idx + 1}`,
      owner: null,
      pendingReceiver: null,
      transferred: false,
      handedOffMidAir: false,
      offset: { x: 0, y: 0, z: 0 },
    }));

    this.prevJaw = { left: 1, right: 1 };
    this.midAirHandoffs = 0;
    this.droppedCount = 0;
    this.statusMessage = 'Grasp a ring on the left side, transfer mid-air to your right grasper, and place on a right peg.';
  }

  step(
    leftPose: FulcrumPoseResult,
    rightPose: FulcrumPoseResult,
    leftFrozen: boolean,
    rightFrozen: boolean,
    nowMs: number,
    recorder?: SessionAssessmentRecorder
  ): PegTransferState {
    const poses: Record<Handedness, FulcrumPoseResult> = { left: leftPose, right: rightPose };
    const frozen: Record<Handedness, boolean> = { left: leftFrozen, right: rightFrozen };
    const sides: Handedness[] = ['left', 'right'];

    // Check shaft-to-shaft near-tip collision
    if (!leftFrozen && !rightFrozen && dist3(leftPose.shaftTip, rightPose.shaftTip) < 0.016) {
      recorder?.recordEvent(nowMs, 'collision', 'warning', 'Instrument tips collided mid-transfer');
    }

    for (const side of sides) {
      if (frozen[side]) continue;
      const pose = poses[side];
      const jaw = pose.joints.jawOpen;
      const prev = this.prevJaw[side];
      const edgeClosed = prev > JAW_CLOSE_THRESHOLD && jaw <= JAW_CLOSE_THRESHOLD;
      const jawReleased = jaw >= JAW_RELEASE_THRESHOLD;
      const ownedRing = this.rings.find((r) => r.owner === side) ?? null;

      // 1. Edge-triggered capture or arming bimanual handoff
      if (!ownedRing && edgeClosed) {
        // First check if arming a mid-air handoff on a ring held by the opposite hand
        const otherSide: Handedness = side === 'left' ? 'right' : 'left';
        const heldByOther = this.rings.find((r) => r.owner === otherSide);
        if (heldByOther && dist3(pose.graspContact, heldByOther.position) <= CAPTURE_RADIUS * 1.15) {
          heldByOther.pendingReceiver = side;
          this.statusMessage = `Bimanual handoff armed on ${heldByOther.label} — open ${otherSide} grasper to complete transfer.`;
        } else {
          // Capture closest unowned ring within capture radius
          const candidates = this.rings
            .filter((r) => r.owner === null)
            .map((r) => ({ ring: r, dist: dist3(pose.graspContact, r.position) }))
            .filter((c) => c.dist <= CAPTURE_RADIUS)
            .sort((a, b) => a.dist - b.dist || a.ring.id.localeCompare(b.ring.id));

          if (candidates.length > 0) {
            const target = candidates[0].ring;
            target.owner = side;
            target.pegId = null;
            target.pendingReceiver = null;
            target.offset = {
              x: target.position.x - pose.graspContact.x,
              y: target.position.y - pose.graspContact.y,
              z: target.position.z - pose.graspContact.z,
            };
            this.statusMessage = `${side.toUpperCase()} grasper secured ${target.label}.`;
            recorder?.recordEvent(nowMs, 'grab', 'info', `${side} grasped ${target.label}`, {
              hand: side,
              targetId: target.id,
            });
          }
        }
      }

      // 2. Hysteresis release or atomic mid-air handoff completion
      if (ownedRing && jawReleased) {
        const receiver = ownedRing.pendingReceiver;
        if (receiver && !frozen[receiver]) {
          const recvPose = poses[receiver];
          const recvStillClosed = recvPose.joints.jawOpen <= JAW_CLOSE_THRESHOLD + 0.08;
          const recvNear = dist3(recvPose.graspContact, ownedRing.position) <= CAPTURE_RADIUS * 1.3;
          const recvFree = !this.rings.some((r) => r.owner === receiver);

          if (recvStillClosed && recvNear && recvFree) {
            ownedRing.owner = receiver;
            ownedRing.pendingReceiver = null;
            ownedRing.handedOffMidAir = true;
            ownedRing.offset = {
              x: ownedRing.position.x - recvPose.graspContact.x,
              y: ownedRing.position.y - recvPose.graspContact.y,
              z: ownedRing.position.z - recvPose.graspContact.z,
            };
            this.midAirHandoffs += 1;
            this.statusMessage = `Clean mid-air handoff of ${ownedRing.label} to ${receiver.toUpperCase()} grasper!`;
            recorder?.recordEvent(nowMs, 'handoff', 'success', `Mid-air handoff of ${ownedRing.label} -> ${receiver}`, {
              hand: receiver,
              targetId: ownedRing.id,
            });
            this.prevJaw[side] = jaw;
            continue;
          }
        }

        // Standard release: check unoccupied peg seating
        ownedRing.owner = null;
        ownedRing.pendingReceiver = null;
        const occupiedPegs = new Set(this.rings.map((r) => r.pegId).filter(Boolean));
        const matchingPeg = this.pegs
          .filter((p) => !occupiedPegs.has(p.id))
          .map((p) => ({ peg: p, dXZ: distXZ(ownedRing.position, p.position) }))
          .filter((c) => c.dXZ <= PEG_SEAT_RADIUS_XZ && ownedRing.position.y <= BOARD_Y + PEG_SEAT_HEIGHT_MAX)
          .sort((a, b) => a.dXZ - b.dXZ)[0];

        if (matchingPeg) {
          ownedRing.pegId = matchingPeg.peg.id;
          ownedRing.position = {
            x: matchingPeg.peg.position.x,
            y: BOARD_Y + 0.012,
            z: matchingPeg.peg.position.z,
          };
          const accPct = Math.max(55, 100 - (matchingPeg.dXZ / PEG_SEAT_RADIUS_XZ) * 40);
          if (matchingPeg.peg.side === 'target') {
            ownedRing.transferred = true;
            this.statusMessage = `${ownedRing.label} seated on target peg ${matchingPeg.peg.index}!`;
            recorder?.recordAccuracySample(accPct);
            recorder?.recordEvent(
              nowMs,
              'placement_success',
              'success',
              `Seated ${ownedRing.label} onto target peg ${matchingPeg.peg.index}`,
              { hand: side, targetId: matchingPeg.peg.id }
            );
          } else {
            ownedRing.transferred = false;
            this.statusMessage = `${ownedRing.label} returned to source peg ${matchingPeg.peg.index}.`;
            recorder?.recordEvent(nowMs, 'release', 'info', `Returned ${ownedRing.label} to source peg`, {
              hand: side,
              targetId: matchingPeg.peg.id,
            });
          }
        } else {
          // Dropped on board floor cleanly outside pegs
          ownedRing.pegId = null;
          ownedRing.transferred = false;
          ownedRing.position = {
            x: Math.max(-0.18, Math.min(0.18, ownedRing.position.x)),
            y: BOARD_Y + 0.008,
            z: Math.max(-0.12, Math.min(0.12, ownedRing.position.z)),
          };
          this.droppedCount += 1;
          this.statusMessage = `${ownedRing.label} dropped on board — grasp to recover.`;
          recorder?.recordEvent(nowMs, 'drop', 'warning', `Dropped ${ownedRing.label} outside pegs`, {
            hand: side,
            targetId: ownedRing.id,
          });
        }
      }

      // Cancel pending handoff if receiver opens early
      for (const ring of this.rings) {
        if (ring.pendingReceiver === side && jaw > JAW_CLOSE_THRESHOLD + 0.1) {
          ring.pendingReceiver = null;
        }
      }

      this.prevJaw[side] = jaw;
    }

    // Update held ring positions to follow owner's graspContact + preserved offset
    for (const ring of this.rings) {
      if (ring.owner && !frozen[ring.owner]) {
        const pose = poses[ring.owner];
        ring.position = {
          x: pose.graspContact.x + ring.offset.x,
          y: Math.max(BOARD_Y + 0.012, pose.graspContact.y + ring.offset.y),
          z: pose.graspContact.z + ring.offset.z,
        };
      }
    }

    const completedTransfers = this.rings.filter((r) => r.transferred).length;
    recorder?.setCompletedObjectives(completedTransfers, this.rings.length);

    return this.getState();
  }

  getState(): PegTransferState {
    const completedTransfers = this.rings.filter((r) => r.transferred).length;
    return {
      pegs: this.pegs.map((p) => ({ ...p, position: { ...p.position } })),
      rings: this.rings.map((r) => ({ ...r, position: { ...r.position }, offset: { ...r.offset } })),
      completedTransfers,
      midAirHandoffs: this.midAirHandoffs,
      droppedCount: this.droppedCount,
      totalRings: this.rings.length,
      complete: completedTransfers === this.rings.length,
      statusMessage: this.statusMessage,
    };
  }
}
