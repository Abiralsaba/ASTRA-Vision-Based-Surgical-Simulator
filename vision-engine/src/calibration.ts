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
  Vec2,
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
    version: 2,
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
  for (let i = 0; i < rgba.length; i += 64) {
    const lum = 0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2];
    lumSum += lum;
    count += 1;
  }
  const avgLum = count > 0 ? lumSum / count : 128;
  if (avgLum < 45) return Math.max(0.15, avgLum / 75);
  if (avgLum > 235) return 0.6;
  if (avgLum >= 75 && avgLum <= 210) return 0.95;
  return 0.78;
}

interface SampleBucket {
  left: ExtractedHandFeatures[];
  right: ExtractedHandFeatures[];
}

const GLITCH_GRACE_MS = 380;
const MAX_HOLD_DRIFT = 0.065;

/**
 * Interactive multi-step webcam calibration wizard collecting median neutral pose,
 * apparent scale depth baseline, wrist frame, and personalized pinch hysteresis thresholds.
 * Includes brief-glitch tolerance and palm-stillness gating for reliable real-webcam capture.
 */
export class CalibrationWizardEngine {
  private step: CalibrationStep = 'CAMERA_CHECK';
  private readonly requiredHoldMs: number;
  private holdStartMs: number | null = null;
  private lastGoodSampleMs: number | null = null;
  private anchorPalm: Partial<Record<Handedness, Vec2>> = {};
  private neutralSamples: SampleBucket = { left: [], right: [] };
  private pinchSamples: SampleBucket = { left: [], right: [] };
  private measuredOpenMedian = 0.65;
  private sensitivity = 1.0;
  private depthSensitivity = 1.0;
  private filterAlgorithm: FilterAlgorithm = 'one_euro';
  private profile: CalibrationProfile | null = null;
  private cameraReady = false;
  private lightingScore = 0.85;

  constructor(requiredHoldMs = 1350) {
    this.requiredHoldMs = requiredHoldMs;
  }

  reset(): void {
    this.step = 'CAMERA_CHECK';
    this.holdStartMs = null;
    this.lastGoodSampleMs = null;
    this.anchorPalm = {};
    this.neutralSamples = { left: [], right: [] };
    this.pinchSamples = { left: [], right: [] };
    this.measuredOpenMedian = 0.65;
    this.profile = null;
  }

  setCameraStatus(ready: boolean, lightingScore = 0.85): void {
    this.cameraReady = ready;
    this.lightingScore = lightingScore;
    if (ready && this.step === 'CAMERA_CHECK') {
      this.step = 'NEUTRAL_POSE';
      this.holdStartMs = null;
      this.lastGoodSampleMs = null;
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

  private checkStillness(activeHands: ExtractedHandFeatures[]): boolean {
    for (const h of activeHands) {
      const anchor = this.anchorPalm[h.side];
      if (!anchor) {
        this.anchorPalm[h.side] = { ...h.palmCenter };
      } else {
        const drift = Math.hypot(h.palmCenter.x - anchor.x, h.palmCenter.y - anchor.y);
        if (drift > MAX_HOLD_DRIFT) {
          return false;
        }
      }
    }
    return true;
  }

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

    const primary = right ?? left;
    const livePinchRatio = primary ? Math.round(primary.normalizedPinchRatio * 100) / 100 : null;
    const liveScale = primary ? Math.round(primary.apparentScale * 1000) / 1000 : null;

    let scaleStatus: 'optimal' | 'too_close' | 'too_far' = 'optimal';
    if (activeHands.some((h) => h.scaleStatus === 'too_close')) scaleStatus = 'too_close';
    else if (activeHands.some((h) => h.scaleStatus === 'too_far')) scaleStatus = 'too_far';

    const framingOk = handsPresent && activeHands.every((h) => h.framingValid && h.scaleValid);

    const framingHint = !handsPresent
      ? requireBothHands
        ? 'Raise both hands into view'
        : 'Raise one or both hands into view'
      : scaleStatus === 'too_close'
        ? 'Move hand(s) slightly farther from the camera'
        : scaleStatus === 'too_far'
          ? 'Move hand(s) slightly closer to the camera'
          : 'Center hand(s) away from the frame border';

    if (this.step === 'CAMERA_CHECK') {
      return {
        step: this.step,
        progress: this.cameraReady ? 0.2 : 0,
        instruction: 'Allow camera access and position yourself in even lighting.',
        statusMessage: this.cameraReady ? 'Camera ready' : 'Waiting for webcam stream...',
        leftDetected,
        rightDetected,
        framingOk,
        scaleStatus,
        livePinchRatio,
        liveScale,
        lightingScore: this.lightingScore,
        stableHoldMs: 0,
        requiredHoldMs: this.requiredHoldMs,
        profile: this.profile,
      };
    }

    if (this.step === 'NEUTRAL_POSE') {
      const openOk = framingOk && activeHands.every((h) => h.normalizedPinchRatio >= 0.36);

      if (openOk) {
        if (this.holdStartMs === null) {
          this.holdStartMs = timestampMs;
          this.anchorPalm = {};
          this.neutralSamples = { left: [], right: [] };
        }
        const steady = this.checkStillness(activeHands);
        if (!steady) {
          // Gently re-anchor instead of hard erroring when user settles into position
          this.holdStartMs = timestampMs;
          this.anchorPalm = {};
          this.neutralSamples = { left: [], right: [] };
        }

        this.lastGoodSampleMs = timestampMs;
        if (left) this.neutralSamples.left.push(left);
        if (right) this.neutralSamples.right.push(right);

        const held = timestampMs - this.holdStartMs;
        const sampleCount = Math.max(this.neutralSamples.left.length, this.neutralSamples.right.length);
        if (held >= this.requiredHoldMs && sampleCount >= 6) {
          const allOpen = [...this.neutralSamples.left, ...this.neutralSamples.right].map(
            (s) => s.normalizedPinchRatio
          );
          this.measuredOpenMedian = Math.max(0.42, median(allOpen));
          this.step = 'PINCH_POSE';
          this.holdStartMs = null;
          this.lastGoodSampleMs = null;
          this.anchorPalm = {};
        }
        return {
          step: this.step,
          progress: 0.2 + 0.3 * Math.min(held / this.requiredHoldMs, 1),
          instruction: 'Hold your open hand(s) comfortably in your neutral working position.',
          statusMessage: steady
            ? `Locking open-hand baseline & depth scale (${Math.min(100, Math.round((held / this.requiredHoldMs) * 100))}%)`
            : 'Hold steady for 1.3 seconds...',
          leftDetected,
          rightDetected,
          framingOk,
          scaleStatus,
          livePinchRatio,
          liveScale,
          lightingScore: this.lightingScore,
          stableHoldMs: held,
          requiredHoldMs: this.requiredHoldMs,
          profile: this.profile,
        };
      }

      // Brief glitch grace tolerance so a single dropped landmark frame doesn't reset progress
      if (
        this.holdStartMs !== null &&
        this.lastGoodSampleMs !== null &&
        timestampMs - this.lastGoodSampleMs <= GLITCH_GRACE_MS
      ) {
        const held = this.lastGoodSampleMs - this.holdStartMs;
        return {
          step: this.step,
          progress: 0.2 + 0.3 * Math.min(held / this.requiredHoldMs, 1),
          instruction: 'Hold your open hand(s) comfortably in your neutral working position.',
          statusMessage: 'Holding baseline...',
          leftDetected,
          rightDetected,
          framingOk,
          scaleStatus,
          livePinchRatio,
          liveScale,
          lightingScore: this.lightingScore,
          stableHoldMs: held,
          requiredHoldMs: this.requiredHoldMs,
          profile: this.profile,
        };
      }

      this.holdStartMs = null;
      this.anchorPalm = {};
      return {
        step: this.step,
        progress: 0.2,
        instruction: 'Show your open hand(s) inside the frame with thumb and index separated.',
        statusMessage: !framingOk ? framingHint : 'Separate your thumb and index finger naturally',
        leftDetected,
        rightDetected,
        framingOk,
        scaleStatus,
        livePinchRatio,
        liveScale,
        lightingScore: this.lightingScore,
        stableHoldMs: 0,
        requiredHoldMs: this.requiredHoldMs,
        profile: this.profile,
      };
    }

    if (this.step === 'PINCH_POSE') {
      const pinchCeiling = Math.min(0.42, this.measuredOpenMedian - 0.14);
      const pinchOk = framingOk && activeHands.every((h) => h.normalizedPinchRatio <= pinchCeiling);

      if (pinchOk) {
        if (this.holdStartMs === null) {
          this.holdStartMs = timestampMs;
          this.anchorPalm = {};
          this.pinchSamples = { left: [], right: [] };
        }
        this.lastGoodSampleMs = timestampMs;
        if (left) this.pinchSamples.left.push(left);
        if (right) this.pinchSamples.right.push(right);

        const held = timestampMs - this.holdStartMs;
        const sampleCount = Math.max(this.pinchSamples.left.length, this.pinchSamples.right.length);
        if (held >= this.requiredHoldMs && sampleCount >= 6) {
          this.profile = this.buildProfileFromSamples();
          this.step = 'SENSITIVITY_CHECK';
          this.holdStartMs = null;
          this.lastGoodSampleMs = null;
          this.anchorPalm = {};
        }
        return {
          step: this.step,
          progress: 0.5 + 0.35 * Math.min(held / this.requiredHoldMs, 1),
          instruction: 'Touch thumb tip and index fingertip together in a steady pinch.',
          statusMessage: `Calibrating closed pinch hysteresis (${Math.min(100, Math.round((held / this.requiredHoldMs) * 100))}%)`,
          leftDetected,
          rightDetected,
          framingOk,
          scaleStatus,
          livePinchRatio,
          liveScale,
          lightingScore: this.lightingScore,
          stableHoldMs: held,
          requiredHoldMs: this.requiredHoldMs,
          profile: this.profile,
        };
      }

      if (
        this.holdStartMs !== null &&
        this.lastGoodSampleMs !== null &&
        timestampMs - this.lastGoodSampleMs <= GLITCH_GRACE_MS
      ) {
        const held = this.lastGoodSampleMs - this.holdStartMs;
        return {
          step: this.step,
          progress: 0.5 + 0.35 * Math.min(held / this.requiredHoldMs, 1),
          instruction: 'Touch thumb tip and index fingertip together in a steady pinch.',
          statusMessage: 'Holding pinch sample...',
          leftDetected,
          rightDetected,
          framingOk,
          scaleStatus,
          livePinchRatio,
          liveScale,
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
        statusMessage: !framingOk
          ? framingHint
          : `Touch thumb tip & index tip together (ratio ${livePinchRatio ?? '—'} → target <= ${pinchCeiling.toFixed(2)})`,
        leftDetected,
        rightDetected,
        framingOk,
        scaleStatus,
        livePinchRatio,
        liveScale,
        lightingScore: this.lightingScore,
        stableHoldMs: 0,
        requiredHoldMs: this.requiredHoldMs,
        profile: this.profile,
      };
    }

    if (this.step === 'SENSITIVITY_CHECK') {
      return {
        step: this.step,
        progress: 0.9,
        instruction: 'Verify cursor response in the live test box below, then launch.',
        statusMessage: 'Personalized hand profile computed — test grab response & confirm',
        leftDetected,
        rightDetected,
        framingOk,
        scaleStatus,
        livePinchRatio,
        liveScale,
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
      scaleStatus,
      livePinchRatio,
      liveScale,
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
      const neutralScale = Math.max(0.05, median(fallbackNeutral.map((s) => s.apparentScale)));
      const neutralFrame = orthonormalizeFrame(fallbackNeutral.map((s) => s.palmFrame));

      const openPinchRatio = Math.max(0.38, median(fallbackNeutral.map((s) => s.normalizedPinchRatio)));
      const closedPinchRatio =
        fallbackPinch.length > 0
          ? Math.min(openPinchRatio - 0.14, Math.max(0.04, median(fallbackPinch.map((s) => s.normalizedPinchRatio))))
          : Math.max(0.1, openPinchRatio * 0.25);

      const span = Math.max(0.14, openPinchRatio - closedPinchRatio);
      return {
        homePalm: { x: homeX, y: homeY },
        neutralScale,
        neutralFrame,
        openPinchRatio,
        closedPinchRatio,
        pinchActivateThreshold: closedPinchRatio + 0.3 * span,
        pinchReleaseThreshold: closedPinchRatio + 0.64 * span,
      };
    };

    return {
      ...fallback,
      version: 2,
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
