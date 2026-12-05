import type {
  ExtractedHandFeatures,
  FingerStates,
  Handedness,
  Landmark3D,
  PalmFrame,
  RawHandDetection,
  Vec3,
} from './types';

const PALM_SCALE_PAIRS: ReadonlyArray<readonly [number, number]> = [
  [0, 5],
  [0, 9],
  [0, 13],
  [0, 17],
  [5, 17],
  [5, 13],
  [9, 17],
];

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

function sub3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function add3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

function scale3(v: Vec3, s: number): Vec3 {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}

function dot3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function norm3(v: Vec3): number {
  return Math.hypot(v.x, v.y, v.z);
}

function normalize3(v: Vec3): Vec3 | null {
  const n = norm3(v);
  if (n <= 1e-6) return null;
  return { x: v.x / n, y: v.y / n, z: v.z / n };
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : 0.5 * (sorted[mid - 1] + sorted[mid]);
}

function aspectPoint(lm: Landmark3D, aspectRatio: number): Vec3 {
  return {
    x: lm.x * aspectRatio,
    y: lm.y,
    z: (lm.z ?? 0) * aspectRatio,
  };
}

/**
 * Computes an orthonormal right-handed palm coordinate frame from wrist + 4 MCP knuckles.
 */
export function computePalmFrame(landmarks: Landmark3D[], aspectRatio = 16 / 9): PalmFrame {
  const p0 = aspectPoint(landmarks[0], aspectRatio);
  const k5 = aspectPoint(landmarks[5], aspectRatio);
  const k9 = aspectPoint(landmarks[9], aspectRatio);
  const k13 = aspectPoint(landmarks[13], aspectRatio);
  const k17 = aspectPoint(landmarks[17], aspectRatio);

  const knuckleCenter: Vec3 = {
    x: 0.25 * (k5.x + k9.x + k13.x + k17.x),
    y: 0.25 * (k5.y + k9.y + k13.y + k17.y),
    z: 0.25 * (k5.z + k9.z + k13.z + k17.z),
  };

  const longitudinal = normalize3(sub3(knuckleCenter, p0)) ?? { x: 0, y: -1, z: 0 };

  // Least-squares transverse line across index -> pinky MCPs
  const tRaw: Vec3 = {
    x: (-1.5 * k5.x - 0.5 * k9.x + 0.5 * k13.x + 1.5 * k17.x) / 5,
    y: (-1.5 * k5.y - 0.5 * k9.y + 0.5 * k13.y + 1.5 * k17.y) / 5,
    z: (-1.5 * k5.z - 0.5 * k9.z + 0.5 * k13.z + 1.5 * k17.z) / 5,
  };

  const tOrtho = sub3(tRaw, scale3(longitudinal, dot3(longitudinal, tRaw)));
  const transverse = normalize3(tOrtho) ?? { x: 1, y: 0, z: 0 };
  const normal = normalize3(cross3(longitudinal, transverse)) ?? { x: 0, y: 0, z: 1 };

  return { longitudinal, transverse, normal };
}

/**
 * Swing-twist parallel-transport decomposition yielding axial wrist roll in [-pi, pi]
 * without Euler gimbal lock as the palm pitches or yaws.
 */
export function computeRelativeWristTwist(neutral: PalmFrame, current: PalmFrame): number {
  const a = neutral.longitudinal;
  const b = current.longitudinal;
  const c = clamp(dot3(a, b), -1, 1);

  // Guard antiparallel singularity
  if (c < -0.95) {
    return 0;
  }

  const v = cross3(a, b);
  const vCrossT0 = cross3(v, neutral.transverse);
  const vCross2 = cross3(v, vCrossT0);
  const transported = add3(
    add3(neutral.transverse, vCrossT0),
    scale3(vCross2, 1 / (1 + c))
  );

  const sinVal = dot3(b, cross3(transported, current.transverse));
  const cosVal = dot3(transported, current.transverse);
  return Math.atan2(sinVal, cosVal);
}

/**
 * Evaluates per-finger extension and curl ratios using distance from wrist relative to MCPs.
 */
export function computeFingerStates(landmarks: Landmark3D[], aspectRatio = 16 / 9): FingerStates {
  const p = (idx: number) => aspectPoint(landmarks[idx], aspectRatio);
  const wrist = p(0);

  const dist = (a: Vec3, b: Vec3) => norm3(sub3(a, b));

  const fingerRatio = (mcpIdx: number, pipIdx: number, tipIdx: number) => {
    const dMcp = Math.max(dist(wrist, p(mcpIdx)), 1e-4);
    const dPip = Math.max(dist(wrist, p(pipIdx)), 1e-4);
    const dTip = dist(wrist, p(tipIdx));
    // Curl = 0 when extended straight, approaches 1 when fully folded toward wrist
    const ratio = dTip / Math.max(dPip, dMcp);
    const curl = clamp(1 - (ratio - 0.85) / 0.55, 0, 1);
    return { extended: ratio > 1.12, curl };
  };

  const thumbExt = dist(p(4), p(17)) > dist(p(3), p(17)) * 1.06;
  const idx = fingerRatio(5, 6, 8);
  const mid = fingerRatio(9, 10, 12);
  const rng = fingerRatio(13, 14, 16);
  const pnk = fingerRatio(17, 18, 20);

  const isPointing = idx.extended && !mid.extended && !rng.extended && !pnk.extended;
  const isOpenPalm = idx.extended && mid.extended && rng.extended && pnk.extended;
  const indexMidGap = dist(p(8), p(12)) / Math.max(dist(p(5), p(9)), 1e-4);
  const isScissorGesture =
    idx.extended && mid.extended && !rng.extended && !pnk.extended && indexMidGap < 1.15;

  return {
    thumbExtended: thumbExt,
    indexExtended: idx.extended,
    middleExtended: mid.extended,
    ringExtended: rng.extended,
    pinkyExtended: pnk.extended,
    indexCurl: idx.curl,
    middleCurl: mid.curl,
    ringCurl: rng.curl,
    pinkyCurl: pnk.curl,
    isPointing,
    isOpenPalm,
    isScissorGesture,
  };
}

/**
 * Maps detector handedness labels to physical left/right hands, rejecting ambiguous duplicate labels.
 */
export function resolveHandednessPairs(
  detections: RawHandDetection[],
  mirrored = true
): Partial<Record<Handedness, RawHandDetection>> {
  const grouped: Record<Handedness, RawHandDetection[]> = { left: [], right: [] };

  for (const det of detections) {
    if (!det || !Array.isArray(det.landmarks) || det.landmarks.length !== 21) continue;
    const allFinite = det.landmarks.every(
      (lm) => Number.isFinite(lm.x) && Number.isFinite(lm.y) && Number.isFinite(lm.z ?? 0)
    );
    if (!allFinite) continue;

    let side: Handedness;
    if (mirrored) {
      side = det.label === 'Left' ? 'right' : 'left';
    } else {
      side = det.label === 'Left' ? 'left' : 'right';
    }
    grouped[side].push(det);
  }

  const out: Partial<Record<Handedness, RawHandDetection>> = {};
  // Reject duplicate labels on the same side rather than guessing from screen X
  if (grouped.left.length === 1) out.left = grouped.left[0];
  if (grouped.right.length === 1) out.right = grouped.right[0];
  return out;
}

/**
 * Extracts decoupled, scale-normalized, orientation-aware features from 21 hand landmarks.
 */
export function extractHandFeatures(
  detection: RawHandDetection,
  side: Handedness,
  timestampMs: number,
  aspectRatio = 16 / 9
): ExtractedHandFeatures | null {
  const lms = detection.landmarks;
  if (!lms || lms.length !== 21) return null;

  // 1. Decoupled palm center (wrist + 4 MCP knuckles) so pinching never drags the cursor
  const palmCenter = {
    x: clamp(
      0.4 * lms[0].x + 0.15 * (lms[5].x + lms[9].x + lms[13].x + lms[17].x),
      0,
      1
    ),
    y: clamp(
      0.4 * lms[0].y + 0.15 * (lms[5].y + lms[9].y + lms[13].y + lms[17].y),
      0,
      1
    ),
  };

  // 2. Apparent palm scale: aspect-corrected median of 7 stable palm bone lengths
  const pairDistances = PALM_SCALE_PAIRS.map(([a, b]) =>
    norm3(sub3(aspectPoint(lms[a], aspectRatio), aspectPoint(lms[b], aspectRatio)))
  );
  const apparentScale = Math.max(median(pairDistances), 1e-4);

  // 3. Normalized thumb-index pinch ratio
  const thumbAsp = aspectPoint(lms[4], aspectRatio);
  const indexAsp = aspectPoint(lms[8], aspectRatio);
  const rawPinchDistance = Math.hypot(lms[8].x - lms[4].x, lms[8].y - lms[4].y);
  const aspectPinch2D = Math.hypot(indexAsp.x - thumbAsp.x, indexAsp.y - thumbAsp.y);
  const normalizedPinchRatio = aspectPinch2D / apparentScale;

  // 4. Palm orientation frame
  const palmFrame = computePalmFrame(lms, aspectRatio);

  // 5. Finger curl states
  const fingers = computeFingerStates(lms, aspectRatio);

  // 6. Framing and working-distance quality gates tuned for real MacBook/desktop webcams
  const framingValid = lms.every(
    (lm) => lm.x >= 0.02 && lm.x <= 0.98 && lm.y >= 0.02 && lm.y <= 0.98
  );
  const scaleStatus: 'optimal' | 'too_close' | 'too_far' =
    apparentScale < 0.038 ? 'too_far' : apparentScale > 0.58 ? 'too_close' : 'optimal';
  const scaleValid = scaleStatus === 'optimal';

  return {
    side,
    timestampMs,
    confidence: clamp(detection.score ?? 1, 0, 1),
    palmCenter,
    indexTip: { x: clamp(lms[8].x, 0, 1), y: clamp(lms[8].y, 0, 1) },
    thumbTip: { x: clamp(lms[4].x, 0, 1), y: clamp(lms[4].y, 0, 1) },
    apparentScale,
    palmFrame,
    normalizedPinchRatio,
    rawPinchDistance,
    fingers,
    framingValid,
    scaleValid,
    scaleStatus,
    landmarks: lms,
  };
}
