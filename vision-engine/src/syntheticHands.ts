import type { Handedness, Landmark3D, RawHandDetection } from './types';

export interface SyntheticHandPose {
  side: Handedness;
  /** Palm center in mirrored [0, 1] image coordinates */
  palmX: number;
  palmY: number;
  /** Apparent palm scale (~0.155 neutral) */
  scale?: number;
  /** Normalized pinch distance ratio (0.72 open, 0.14 closed) */
  pinchRatio?: number;
  /** Wrist axial roll in radians */
  wristRollRad?: number;
  /** Detection confidence in [0, 1] */
  confidence?: number;
  /** Optional additive Gaussian-like deterministic jitter amplitude */
  jitterAmp?: number;
  /** Optional deterministic frame index for reproducible jitter */
  frameIndex?: number;
  /** Finger posture preset */
  posture?: 'open' | 'pinch' | 'pointing' | 'scissor';
}

function deterministicNoise(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

/**
 * Generates a geometrically valid 21-landmark MediaPipe hand skeleton for deterministic
 * automated testing without requiring a physical webcam.
 */
export function buildSyntheticHandDetection(
  pose: SyntheticHandPose,
  mirrored = true,
  aspectRatio = 16 / 9
): RawHandDetection {
  const s = pose.scale ?? 0.155;
  const pinchRatio =
    pose.pinchRatio ??
    (pose.posture === 'pinch' ? 0.14 : pose.posture === 'scissor' ? 0.55 : 0.72);
  const roll = pose.wristRollRad ?? 0;
  const jitter = pose.jitterAmp ?? 0;
  const fi = pose.frameIndex ?? 0;

  const cosR = Math.cos(roll);
  const sinR = Math.sin(roll);

  // Convert local aspect-space palm offsets (lx, ly, lz) into normalized image coords
  // Note: in MediaPipe image coords, +Y points downward, so fingers extend along -Y
  const toImage = (lx: number, ly: number, lz: number, idx: number): Landmark3D => {
    const rx = lx * cosR - ly * sinR;
    const ry = lx * sinR + ly * cosR;
    const jx = jitter > 0 ? deterministicNoise(fi * 31 + idx * 7 + 1) * jitter : 0;
    const jy = jitter > 0 ? deterministicNoise(fi * 31 + idx * 7 + 2) * jitter : 0;
    return {
      x: pose.palmX + rx / aspectRatio + jx,
      y: pose.palmY + ry + jy,
      z: lz / aspectRatio,
    };
  };

  // Place wrist and 4 MCP knuckles so that 0.40*L0 + 0.15*(L5+L9+L13+L17) == (palmX, palmY)
  // Let wrist be at (0, +0.60*s) and MCP centroid at (0, -0.40*s) => 0.4*0.6 + 0.6*(-0.4) = 0!
  const lms: Landmark3D[] = new Array(21);
  lms[0] = toImage(0, 0.6 * s, 0, 0);

  // MCP knuckles spanning transverse width ~0.95*s
  const mcpX = [-0.45 * s, -0.15 * s, 0.15 * s, 0.45 * s];
  const mcpY = -0.4 * s;
  lms[5] = toImage(mcpX[0], mcpY, 0, 5);
  lms[9] = toImage(mcpX[1], mcpY, 0, 9);
  lms[13] = toImage(mcpX[2], mcpY, 0, 13);
  lms[17] = toImage(mcpX[3], mcpY, 0, 17);

  // Index finger (5 -> 6 -> 7 -> 8)
  const idxExt = pose.posture === 'pointing' || pose.posture === 'open' || pose.posture === 'scissor';
  const idxTipX = mcpX[0] - 0.05 * s;
  const idxTipY = idxExt ? mcpY - 0.88 * s : mcpY - 0.48 * s;
  lms[6] = toImage(mcpX[0], mcpY - 0.35 * s, 0, 6);
  lms[7] = toImage(idxTipX, (mcpY - 0.35 * s + idxTipY) * 0.5, 0, 7);
  lms[8] = toImage(idxTipX, idxTipY, 0, 8);

  // Thumb (1 -> 2 -> 3 -> 4): place thumb tip at exact pinchRatio * s distance from index tip
  const desiredPinchDist = pinchRatio * s;
  const thumbTipX = idxTipX - desiredPinchDist * 0.85;
  const thumbTipY = idxTipY + desiredPinchDist * 0.52678;
  lms[1] = toImage(-0.28 * s, 0.32 * s, 0, 1);
  lms[2] = toImage(-0.48 * s, 0.08 * s, 0, 2);
  lms[3] = toImage((thumbTipX - 0.48 * s) * 0.5, (thumbTipY + 0.08 * s) * 0.5, 0, 3);
  lms[4] = toImage(thumbTipX, thumbTipY, 0, 4);

  // Middle, Ring, Pinky depending on posture
  const curlMap = {
    open: [true, true, true],
    pinch: [true, true, true],
    pointing: [false, false, false],
    scissor: [true, false, false],
  }[pose.posture ?? 'open'];

  const fingerDefs: Array<[number, number, number, number, boolean]> = [
    [9, 10, 11, 12, curlMap[0]],
    [13, 14, 15, 16, curlMap[1]],
    [17, 18, 19, 20, curlMap[2]],
  ];

  fingerDefs.forEach(([mcp, pip, dip, tip, extended], idx) => {
    const bx = mcpX[idx + 1];
    const scissorShift = pose.posture === 'scissor' && idx === 0 ? -0.18 * s : 0;
    if (extended) {
      lms[pip] = toImage(bx, mcpY - 0.36 * s, 0, pip);
      lms[dip] = toImage(bx + scissorShift * 0.5, mcpY - 0.65 * s, 0, dip);
      lms[tip] = toImage(bx + scissorShift, mcpY - 0.9 * s, 0, tip);
    } else {
      lms[pip] = toImage(bx, mcpY - 0.25 * s, 0, pip);
      lms[dip] = toImage(bx, mcpY - 0.08 * s, 0, dip);
      lms[tip] = toImage(bx, mcpY + 0.16 * s, 0, tip);
    }
  });

  // Detector label before mirror swap
  const label: 'Left' | 'Right' = mirrored
    ? pose.side === 'left'
      ? 'Right'
      : 'Left'
    : pose.side === 'left'
      ? 'Left'
      : 'Right';

  return {
    label,
    score: pose.confidence ?? 0.96,
    landmarks: lms,
  };
}
