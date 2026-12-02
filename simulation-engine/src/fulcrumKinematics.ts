import type { Handedness, Vec3 } from '@astra/vision-engine';

export interface FulcrumJointState {
  /** Horizontal trocar pivot angle in radians */
  yawRad: number;
  /** Vertical trocar pivot angle in radians */
  pitchRad: number;
  /** Insertion depth past trocar pivot in meters */
  insertionM: number;
  /** Axial shaft roll in radians */
  rollRad: number;
  /** Jaw aperture in [0, 1] */
  jawOpen: number;
}

export interface FulcrumPoseResult {
  side: Handedness;
  trocarPivot: Vec3;
  handleEnd: Vec3;
  shaftTip: Vec3;
  graspContact: Vec3;
  leftJawTip: Vec3;
  rightJawTip: Vec3;
  shaftDirection: Vec3;
  joints: FulcrumJointState;
}

export const FULCRUM_CONSTANTS = {
  trocarLeft: { x: -0.115, y: 0.23, z: 0.18 } as Vec3,
  trocarRight: { x: 0.115, y: 0.23, z: 0.18 } as Vec3,
  yawMinRad: (-56 * Math.PI) / 180,
  yawMaxRad: (56 * Math.PI) / 180,
  pitchMinRad: (-42 * Math.PI) / 180,
  pitchMaxRad: (42 * Math.PI) / 180,
  insertionMinM: 0.12,
  insertionMaxM: 0.45,
  handleLengthM: 0.18,
  jawLengthM: 0.028,
  jawMaxHalfAngleRad: (28 * Math.PI) / 180,
  maxYawRateRadPerSec: (70 * Math.PI) / 180,
  maxPitchRateRadPerSec: (70 * Math.PI) / 180,
  maxInsertionRateMPerSec: 0.30,
  maxRollRateRadPerSec: (150 * Math.PI) / 180,
  maxJawRatePerSec: 8.5,
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function rotatePoint(v: Vec3, yaw: number, pitch: number, roll: number): Vec3 {
  // Apply intrinsic R = Ry(yaw) * Rx(pitch) * Rz(roll)
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  const x1 = v.x * cr - v.y * sr;
  const y1 = v.x * sr + v.y * cr;
  const z1 = v.z;

  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const x2 = x1;
  const y2 = y1 * cp - z1 * sp;
  const z2 = y1 * sp + z1 * cp;

  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  return {
    x: x2 * cy + z2 * sy,
    y: y2,
    z: -x2 * sy + z2 * cy,
  };
}

function add3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function getTrocarPivot(side: Handedness): Vec3 {
  return side === 'left'
    ? { ...FULCRUM_CONSTANTS.trocarLeft }
    : { ...FULCRUM_CONSTANTS.trocarRight };
}

export function createNeutralFulcrumJoints(side: Handedness): FulcrumJointState {
  return {
    yawRad: side === 'left' ? (-20 * Math.PI) / 180 : (20 * Math.PI) / 180,
    pitchRad: (-22 * Math.PI) / 180,
    insertionM: 0.28,
    rollRad: 0,
    jawOpen: 0.85,
  };
}

/**
 * Forward kinematics for a fixed-trocar laparoscopic instrument in Three.js Y-up space.
 * The distal axis points along local (0, -1, -1) normalized? Simpler & exact:
 * Local -Y points down into the surgical cavity, rotated by Ry(yaw)*Rx(pitch)*Rz(roll)
 * from a reference forward-down orientation so every point on the shaft stays strictly
 * collinear with trocarPivot (zero pivot drift).
 */
export function computeFulcrumPose(side: Handedness, joints: FulcrumJointState): FulcrumPoseResult {
  const pivot = getTrocarPivot(side);
  const clamped: FulcrumJointState = {
    yawRad: clamp(joints.yawRad, FULCRUM_CONSTANTS.yawMinRad, FULCRUM_CONSTANTS.yawMaxRad),
    pitchRad: clamp(joints.pitchRad, FULCRUM_CONSTANTS.pitchMinRad, FULCRUM_CONSTANTS.pitchMaxRad),
    insertionM: clamp(joints.insertionM, FULCRUM_CONSTANTS.insertionMinM, FULCRUM_CONSTANTS.insertionMaxM),
    rollRad: clamp(joints.rollRad, -Math.PI, Math.PI),
    jawOpen: clamp(joints.jawOpen, 0, 1),
  };

  // Base distal direction before yaw/pitch/roll points straight along (0, -0.78, -0.625) unitized -> or local -Z rotated by -45deg X
  // Using pure local -Z rotated by (pitch - pi/4) guarantees simple invertible analytical IK!
  const effPitch = clamped.pitchRad - Math.PI * 0.28;
  const shaftDir = rotatePoint({ x: 0, y: 0, z: -1 }, clamped.yawRad, effPitch, clamped.rollRad);

  const shaftTip: Vec3 = {
    x: pivot.x + shaftDir.x * clamped.insertionM,
    y: pivot.y + shaftDir.y * clamped.insertionM,
    z: pivot.z + shaftDir.z * clamped.insertionM,
  };

  const handleEnd: Vec3 = {
    x: pivot.x - shaftDir.x * FULCRUM_CONSTANTS.handleLengthM,
    y: pivot.y - shaftDir.y * FULCRUM_CONSTANTS.handleLengthM,
    z: pivot.z - shaftDir.z * FULCRUM_CONSTANTS.handleLengthM,
  };

  const halfAngle = FULCRUM_CONSTANTS.jawMaxHalfAngleRad * clamped.jawOpen;
  const jLen = FULCRUM_CONSTANTS.jawLengthM;
  const jawLocalL: Vec3 = { x: -jLen * Math.sin(halfAngle), y: 0, z: -jLen * Math.cos(halfAngle) };
  const jawLocalR: Vec3 = { x: jLen * Math.sin(halfAngle), y: 0, z: -jLen * Math.cos(halfAngle) };
  const contactLocal: Vec3 = { x: 0, y: 0, z: -jLen * 0.72 * Math.cos(halfAngle) };

  const leftJawTip = add3(shaftTip, rotatePoint(jawLocalL, clamped.yawRad, effPitch, clamped.rollRad));
  const rightJawTip = add3(shaftTip, rotatePoint(jawLocalR, clamped.yawRad, effPitch, clamped.rollRad));
  const graspContact = add3(shaftTip, rotatePoint(contactLocal, clamped.yawRad, effPitch, clamped.rollRad));

  return {
    side,
    trocarPivot: pivot,
    handleEnd,
    shaftTip,
    graspContact,
    leftJawTip,
    rightJawTip,
    shaftDirection: shaftDir,
    joints: clamped,
  };
}

/**
 * Exact analytical Inverse Kinematics placing the instrument's grasp contact point at targetPos
 * while maintaining zero pivot drift through the fixed trocar port.
 */
export function solveFulcrumIK(
  side: Handedness,
  targetContact: Vec3,
  rollRad = 0,
  jawOpen = 0.5
): FulcrumJointState {
  const pivot = getTrocarPivot(side);
  const dx = targetContact.x - pivot.x;
  const dy = targetContact.y - pivot.y;
  const dz = targetContact.z - pivot.z;
  const dist = Math.max(Math.hypot(dx, dy, dz), 1e-4);

  // Forward direction is:
  // dir = Ry(yaw) * Rx(effPitch) * (0, 0, -1)
  // Rx(effPitch) * (0,0,-1) = (0, sin(effPitch), -cos(effPitch))
  // Ry(yaw) * (0, sin(ep), -cos(ep)) = (-sin(yaw)*cos(ep), sin(ep), -cos(yaw)*cos(ep))
  const ux = dx / dist;
  const uy = dy / dist;
  const uz = dz / dist;

  const effPitch = Math.asin(clamp(uy, -0.999, 0.999));
  const yawRad = Math.atan2(-ux, -uz);
  const pitchRad = effPitch + Math.PI * 0.28;

  const halfAngle = FULCRUM_CONSTANTS.jawMaxHalfAngleRad * clamp(jawOpen, 0, 1);
  const contactOffset = FULCRUM_CONSTANTS.jawLengthM * 0.72 * Math.cos(halfAngle);
  const insertionM = dist - contactOffset;

  return {
    yawRad: clamp(yawRad, FULCRUM_CONSTANTS.yawMinRad, FULCRUM_CONSTANTS.yawMaxRad),
    pitchRad: clamp(pitchRad, FULCRUM_CONSTANTS.pitchMinRad, FULCRUM_CONSTANTS.pitchMaxRad),
    insertionM: clamp(insertionM, FULCRUM_CONSTANTS.insertionMinM, FULCRUM_CONSTANTS.insertionMaxM),
    rollRad: clamp(rollRad, -Math.PI, Math.PI),
    jawOpen: clamp(jawOpen, 0, 1),
  };
}

/**
 * Rate-limited approach step from current joint state toward target joint state.
 */
export function stepFulcrumJoints(
  current: FulcrumJointState,
  target: FulcrumJointState,
  dt: number
): FulcrumJointState {
  const safeDt = Math.min(Math.max(dt, 1 / 240), 0.05);
  const approach = (cur: number, dst: number, maxRate: number) => {
    const diff = dst - cur;
    const maxStep = maxRate * safeDt;
    return cur + Math.sign(diff) * Math.min(Math.abs(diff), maxStep);
  };

  return {
    yawRad: approach(current.yawRad, target.yawRad, FULCRUM_CONSTANTS.maxYawRateRadPerSec),
    pitchRad: approach(current.pitchRad, target.pitchRad, FULCRUM_CONSTANTS.maxPitchRateRadPerSec),
    insertionM: approach(current.insertionM, target.insertionM, FULCRUM_CONSTANTS.maxInsertionRateMPerSec),
    rollRad: approach(current.rollRad, target.rollRad, FULCRUM_CONSTANTS.maxRollRateRadPerSec),
    jawOpen: approach(current.jawOpen, target.jawOpen, FULCRUM_CONSTANTS.maxJawRatePerSec),
  };
}

/**
 * Computes distance from a trocar pivot to the shaft line segment — must equal 0 (< 1e-6 m).
 */
export function verifyTrocarPivotError(pose: FulcrumPoseResult): number {
  const a = pose.handleEnd;
  const b = pose.shaftTip;
  const p = pose.trocarPivot;
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const abz = b.z - a.z;
  const lenSq = Math.max(abx * abx + aby * aby + abz * abz, 1e-12);
  const t = clamp(((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / lenSq, 0, 1);
  const cx = a.x + t * abx;
  const cy = a.y + t * aby;
  const cz = a.z + t * abz;
  return Math.hypot(p.x - cx, p.y - cy, p.z - cz);
}
