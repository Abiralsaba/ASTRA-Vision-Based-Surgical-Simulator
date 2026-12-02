import { median } from './features';
import type {
  CalibrationProfile,
  CalibrationStep,
  CalibrationWizardState,
  ExtractedHandFeatures,
  FilterAlgorithm,
  HandCalibrationData,
  Handedness,
  PalmFrame,
  Vec3,
} from './types';

function defaultPalmFrame(): PalmFrame {
  return {
    longitudinal: { x: 0, y: -1, z: 0 },
    transverse: { x: 1, y: 0, z: 0 },
    normal: { x: 0, y: 0, z: 1 },
  };
}

function normalize3(v: Vec3): Vec3 {
  const n = Math.hypot(v.x, v.y, v.z);
  if (n <= 1e-6) return { x: 0, y: 0, z: 1 };
  return { x: v.x / n, y: v.y / n, z: v.z / n };
}

function orthonormalizeFrame(frames: PalmFrame[]): PalmFrame {
  if (frames.length === 0) return defaultPalmFrame();
  const l = normalize3({
    x: median(frames.map((f) => f.longitudinal.x)),
    y: median(frames.map((f) => f.longitudinal.y)),
    z: median(frames.map((f) => f.longitudinal.z)),
  });
  const tRaw = {
    x: median(frames.map((f) => f.transverse.x)),
    y: median(frames.map((f) => f.transverse.y)),
    z: median(frames.map((f) => f.transverse.z)),
  };
  const dot = l.x * tRaw.x + l.y * tRaw.y + l.z * tRaw.z;
  const t = normalize3({
    x: tRaw.x - dot * l.x,
    y: tRaw.y - dot * l.y,
    z: tRaw.z - dot * l.z,
  });
  const n = normalize3({
    x: l.y * t.z - l.z * t.y,
    y: l.z * t.x - l.x * t.z,
    z: l.x * t.y - l.y * t.x,
  });
  return { longitudinal: l, transverse: t, normal: n };
}

export function createDefaultCalibrationProfile(
  sensitivity = 1.0,
  filterAlgorithm: FilterAlgorithm = 'one_euro'
): CalibrationProfile {
  const makeHand = (homeX: number): HandCalibrationData => {
    const openPinchRatio = 0.72;
    const closedPinchRatio = 0.16;
    const span = openPinchRatio - closedPinchRatio;
    return {
      homePalm: { x: homeX, y: 0.56 },
      neutralScale: 0.155,
      neutralFrame: defaultPalmFrame(),
      openPinchRatio,
      closedPinchRatio,
      pinchActivateThreshold: closedPinchRatio + 0.28 * span,
      pinchReleaseThreshold: closedPinchRatio + 0.62 * span,
    };
  };

  return {
    version: 1,
    calibratedAt: new Date().toISOString(),
    sensitivity,
    depthSensitivity: 1.0,
    filterAlgorithm,
    workspaceBounds: {
      xMin: -0.55,
      xMax: 0.55,
      yMin: -0.35,
      yMax: 0.45,
      zMin: -0.38,
      zMax: 0.38,
    },
    hands: {
      left: makeHand(0.32),
      right: makeHand(0.68),
    },
  };
}

/**
 * Estimates normalized scene lighting quality in [0, 1] from RGBA video pixels.
 */
export function evaluateLightingQuality(rgba: Uint8ClampedArray): number {
  if (rgba.length < 4) return 0.75;
  let lumSum = 0;
  let count = 0;
  // Subsample stride 16 pixels for O(1) ms frame budget
  for (let i = 0; i < rgba.length; i += 64) {
    const lum = 0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2];
    lumSum += lum;
    count += 1;
  }
  const avgLum = count > 0 ? lumSum / count : 128;
  // Ideal surgical desk luminance lies between 75 and 210
  if (avgLum < 45) return Math.max(0.15, avgLum / 75);
  if (avgLum > 235) return 0.6;
  if (avgLum >= 75 && avgLum <= 210) return 0.95;
  return 0.78;
}

interface SampleBucket {
  left: ExtractedHandFeatures[];
  right: ExtractedHandFeatures[];
}

/**
 * Interactive multi-step webcam calibration wizard collecting median neutral pose,
 * apparent scale depth baseline, wrist frame, and personalized pinch hysteresis thresholds.
 */
export class CalibrationWizardEngine {
  private step: CalibrationStep = 'CAMERA_CHECK';
  private readonly requiredHoldMs: number;
  private holdStartMs: number | null = null;
  private neutralSamples: SampleBucket = { left: [], right: [] };
  private pinchSamples: SampleBucket = { left: [], right: [] };
  private sensitivity = 1.0;
  private depthSensitivity = 1.0;
  private filterAlgorithm: FilterAlgorithm = 'one_euro';
  private profile: CalibrationProfile | null = null;
  private cameraReady = false;
  private lightingScore = 0.85;

  constructor(requiredHoldMs = 1500) {
    this.requiredHoldMs = requiredHoldMs;
  }

  reset(): void {
    this.step = 'CAMERA_CHECK';
    this.holdStartMs = null;
    this.neutralSamples = { left: [], right: [] };
    this.pinchSamples = { left: [], right: [] };
    this.profile = null;
  }

  setCameraStatus(ready: boolean, lightingScore = 0.85): void {
    this.cameraReady = ready;
    this.lightingScore = lightingScore;
    if (ready && this.step === 'CAMERA_CHECK') {
      this.step = 'NEUTRAL_POSE';
      this.holdStartMs = null;
    }
  }

  setTuning(sensitivity: number, depthSensitivity: number, filterAlgorithm: FilterAlgorithm): void {
    this.sensitivity = Math.max(0.4, Math.min(2.2, sensitivity));
    this.depthSensitivity = Math.max(0.4, Math.min(2.2, depthSensitivity));
    this.filterAlgorithm = filterAlgorithm;
    if (this.profile) {
      this.profile = {
        ...this.profile,
        sensitivity: this.sensitivity,
        depthSensitivity: this.depthSensitivity,
        filterAlgorithm: this.filterAlgorithm,
      };
    }
  }

  completeSensitivityStep(): CalibrationProfile {
    if (!this.profile) {
      this.profile = this.buildProfileFromSamples();
    }
    this.profile = {
      ...this.profile,
      sensitivity: this.sensitivity,
      depthSensitivity: this.depthSensitivity,
      filterAlgorithm: this.filterAlgorithm,
      calibratedAt: new Date().toISOString(),
    };
    this.step = 'COMPLETE';
    return this.profile;
  }

  /**
   * Advances calibration given the latest raw (unsmoothed) extracted hand features.
   * Supports both two-hand and single-hand calibration (fills unobserved hand cleanly from mirror defaults).
   */
  update(
    left: ExtractedHandFeatures | null,
    right: ExtractedHandFeatures | null,
    timestampMs: number,
    requireBothHands = false
  ): CalibrationWizardState {
    const leftDetected = Boolean(left);
    const rightDetected = Boolean(right);
    const activeHands = [left, right].filter((h): h is ExtractedHandFeatures => Boolean(h));
    const handsPresent = requireBothHands ? leftDetected && rightDetected : activeHands.length >= 1;
    const framingOk = handsPresent && activeHands.every((h) => h.framingValid && h.scaleValid);

    if (this.step === 'CAMERA_CHECK') {
      return {
        step: this.step,
        progress: this.cameraReady ? 0.2 : 0,
        instruction: 'Allow camera access and position yourself in even lighting.',
        statusMessage: this.cameraReady ? 'Camera ready' : 'Waiting for webcam stream...',
        leftDetected,
        rightDetected,
        framingOk,
        lightingScore: this.lightingScore,
        stableHoldMs: 0,
        requiredHoldMs: this.requiredHoldMs,
        profile: this.profile,
      };
    }

    if (this.step === 'NEUTRAL_POSE') {
      const openOk = framingOk && activeHands.every((h) => h.normalizedPinchRatio >= 0.45);
      if (openOk) {
        if (this.holdStartMs === null) {
          this.holdStartMs = timestampMs;
          this.neutralSamples = { left: [], right: [] };
        }
        if (left) this.neutralSamples.left.push(left);
        if (right) this.neutralSamples.right.push(right);

        const held = timestampMs - this.holdStartMs;
        if (held >= this.requiredHoldMs && (this.neutralSamples.left.length >= 6 || this.neutralSamples.right.length >= 6)) {
          this.step = 'PINCH_POSE';
          this.holdStartMs = null;
        }
        return {
          step: this.step,
          progress: 0.2 + 0.3 * Math.min(held / this.requiredHoldMs, 1),
          instruction: 'Hold your open hand(s) comfortably in your neutral working position.',
          statusMessage: `Capturing neutral baseline & open hand scale (${Math.min(100, Math.round((held / this.requiredHoldMs) * 100))}%)`,
          leftDetected,
          rightDetected,
          framingOk,
          lightingScore: this.lightingScore,
          stableHoldMs: held,
          requiredHoldMs: this.requiredHoldMs,
          profile: this.profile,
        };
      }

      this.holdStartMs = null;
      return {
        step: this.step,
        progress: 0.2,
        instruction: 'Show your open hand(s) inside the frame with thumb and index separated.',
        statusMessage: !handsPresent
          ? 'Raise your hand(s) into view'
          : !framingOk
            ? 'Center hand inside the safe framing box'
            : 'Open thumb and index finger wide',
        leftDetected,
        rightDetected,
        framingOk,
        lightingScore: this.lightingScore,
        stableHoldMs: 0,
        requiredHoldMs: this.requiredHoldMs,
        profile: this.profile,
      };
    }

    if (this.step === 'PINCH_POSE') {
      const pinchOk = framingOk && activeHands.every((h) => h.normalizedPinchRatio <= 0.38);
      if (pinchOk) {
        if (this.holdStartMs === null) {
          this.holdStartMs = timestampMs;
          this.pinchSamples = { left: [], right: [] };
        }
        if (left) this.pinchSamples.left.push(left);
        if (right) this.pinchSamples.right.push(right);

        const held = timestampMs - this.holdStartMs;
        if (held >= this.requiredHoldMs && (this.pinchSamples.left.length >= 6 || this.pinchSamples.right.length >= 6)) {
          this.profile = this.buildProfileFromSamples();
          this.step = 'SENSITIVITY_CHECK';
          this.holdStartMs = null;
        }
        return {
          step: this.step,
          progress: 0.5 + 0.3 * Math.min(held / this.requiredHoldMs, 1),
          instruction: 'Bring thumb tip and index fingertip together in a steady pinch.',
          statusMessage: `Measuring closed pinch threshold (${Math.min(100, Math.round((held / this.requiredHoldMs) * 100))}%)`,
          leftDetected,
          rightDetected,
          framingOk,
          lightingScore: this.lightingScore,
          stableHoldMs: held,
          requiredHoldMs: this.requiredHoldMs,
          profile: this.profile,
        };
      }

      this.holdStartMs = null;
      return {
        step: this.step,
        progress: 0.5,
        instruction: 'Pinch your thumb and index fingertip together and hold steady.',
        statusMessage: !handsPresent
          ? 'Keep hand(s) visible in frame'
          : 'Touch thumb tip and index tip together',
        leftDetected,
        rightDetected,
        framingOk,
        lightingScore: this.lightingScore,
        stableHoldMs: 0,
        requiredHoldMs: this.requiredHoldMs,
        profile: this.profile,
      };
    }

    if (this.step === 'SENSITIVITY_CHECK') {
      return {
        step: this.step,
        progress: 0.85,
        instruction: 'Test cursor response, adjust sensitivity & smoothing filter, then confirm.',
        statusMessage: 'Calibration profile computed — ready to launch simulator',
        leftDetected,
        rightDetected,
        framingOk,
        lightingScore: this.lightingScore,
        stableHoldMs: this.requiredHoldMs,
        requiredHoldMs: this.requiredHoldMs,
        profile: this.profile,
      };
    }

    return {
      step: 'COMPLETE',
      progress: 1.0,
      instruction: 'Calibration complete.',
      statusMessage: 'Calibrated',
      leftDetected,
      rightDetected,
      framingOk,
      lightingScore: this.lightingScore,
      stableHoldMs: this.requiredHoldMs,
      requiredHoldMs: this.requiredHoldMs,
      profile: this.profile,
    };
  }

  private buildProfileFromSamples(): CalibrationProfile {
    const fallback = createDefaultCalibrationProfile(this.sensitivity, this.filterAlgorithm);

    const buildHand = (side: Handedness): HandCalibrationData => {
      const neutral = this.neutralSamples[side];
      const pinch = this.pinchSamples[side];
      const mirrorSide: Handedness = side === 'left' ? 'right' : 'left';
      const fallbackNeutral = neutral.length > 0 ? neutral : this.neutralSamples[mirrorSide];
      const fallbackPinch = pinch.length > 0 ? pinch : this.pinchSamples[mirrorSide];

      if (fallbackNeutral.length === 0) {
        return fallback.hands[side];
      }

      const usingMirror = neutral.length === 0;
      const homeX = usingMirror
        ? Math.max(0.18, Math.min(0.82, 1 - median(fallbackNeutral.map((s) => s.palmCenter.x))))
        : median(neutral.map((s) => s.palmCenter.x));
      const homeY = median(fallbackNeutral.map((s) => s.palmCenter.y));
      const neutralScale = Math.max(0.06, median(fallbackNeutral.map((s) => s.apparentScale)));
      const neutralFrame = orthonormalizeFrame(fallbackNeutral.map((s) => s.palmFrame));

      const openPinchRatio = Math.max(0.42, median(fallbackNeutral.map((s) => s.normalizedPinchRatio)));
      const closedPinchRatio =
        fallbackPinch.length > 0
          ? Math.min(openPinchRatio - 0.16, Math.max(0.05, median(fallbackPinch.map((s) => s.normalizedPinchRatio))))
          : Math.max(0.12, openPinchRatio * 0.26);

      const span = Math.max(0.16, openPinchRatio - closedPinchRatio);
      return {
        homePalm: { x: homeX, y: homeY },
        neutralScale,
        neutralFrame,
        openPinchRatio,
        closedPinchRatio,
        pinchActivateThreshold: closedPinchRatio + 0.28 * span,
        pinchReleaseThreshold: closedPinchRatio + 0.62 * span,
      };
    };

    return {
      ...fallback,
      calibratedAt: new Date().toISOString(),
      sensitivity: this.sensitivity,
      depthSensitivity: this.depthSensitivity,
      filterAlgorithm: this.filterAlgorithm,
      hands: {
        left: buildHand('left'),
        right: buildHand('right'),
      },
    };
  }
}
