import { createDefaultCalibrationProfile } from './calibration';
import { extractHandFeatures, resolveHandednessPairs } from './features';
import { HandGrabStateMachine, type GrabMachineOptions } from './grabStateMachine';
import type {
  CalibrationProfile,
  ExtractedHandFeatures,
  Handedness,
  HoverCandidate,
  RawHandDetection,
  SurgicalInstrumentType,
  VisionPipelineFrame,
} from './types';

export interface DualHandPipelineConfig {
  mirrored?: boolean;
  aspectRatio?: number;
  calibration?: CalibrationProfile;
  grabOptions?: Partial<GrabMachineOptions>;
}

/**
 * Coordinates both left and right hands from raw MediaPipe landmark detections
 * through decoupled feature extraction, adaptive filtering, and strict 8-state grab ownership.
 * Enforces cross-hand mutual exclusion (one hand cannot silently steal an object owned by the other).
 */
export class DualHandVisionPipeline {
  private mirrored: boolean;
  private aspectRatio: number;
  private calibration: CalibrationProfile;
  readonly leftMachine: HandGrabStateMachine;
  readonly rightMachine: HandGrabStateMachine;

  private lastFrameTs = 0;
  private smoothedFps = 0;

  constructor(config: DualHandPipelineConfig = {}) {
    this.mirrored = config.mirrored ?? true;
    this.aspectRatio = config.aspectRatio ?? 16 / 9;
    this.calibration = config.calibration ?? createDefaultCalibrationProfile();
    this.leftMachine = new HandGrabStateMachine('left', this.calibration, config.grabOptions);
    this.rightMachine = new HandGrabStateMachine('right', this.calibration, config.grabOptions);
  }

  setCalibration(profile: CalibrationProfile): void {
    this.calibration = profile;
    this.leftMachine.setCalibration(profile);
    this.rightMachine.setCalibration(profile);
  }

  getCalibration(): CalibrationProfile {
    return this.calibration;
  }

  setAspectRatio(aspectRatio: number): void {
    if (Number.isFinite(aspectRatio) && aspectRatio > 0.2) {
      this.aspectRatio = aspectRatio;
    }
  }

  setInstrument(side: Handedness, instrument: SurgicalInstrumentType): void {
    if (side === 'left') this.leftMachine.setInstrument(instrument);
    else this.rightMachine.setInstrument(instrument);
  }

  resetOwnership(): void {
    this.leftMachine.forceRelease();
    this.rightMachine.forceRelease();
  }

  extractRawFeatures(
    detections: RawHandDetection[],
    timestampMs: number
  ): { left: ExtractedHandFeatures | null; right: ExtractedHandFeatures | null } {
    const pairs = resolveHandednessPairs(detections, this.mirrored);
    return {
      left: pairs.left
        ? extractHandFeatures(pairs.left, 'left', timestampMs, this.aspectRatio)
        : null,
      right: pairs.right
        ? extractHandFeatures(pairs.right, 'right', timestampMs, this.aspectRatio)
        : null,
    };
  }

  processFrame(
    detections: RawHandDetection[],
    candidatesByHand: { left: HoverCandidate[]; right: HoverCandidate[] },
    timestampMs: number,
    inferenceMs = 0,
    source: 'webcam' | 'synthetic' = 'webcam'
  ): VisionPipelineFrame {
    if (this.lastFrameTs > 0 && timestampMs > this.lastFrameTs) {
      const instFps = 1000 / Math.max(timestampMs - this.lastFrameTs, 1);
      this.smoothedFps = this.smoothedFps === 0 ? instFps : this.smoothedFps * 0.85 + instFps * 0.15;
    }
    this.lastFrameTs = timestampMs;

    const extracted = this.extractRawFeatures(detections, timestampMs);

    // Prevent silent ownership theft: tag objects already held by the opposite hand
    const rightHeld = this.rightMachine.getHeldObjectId();
    const leftCandidates = candidatesByHand.left.map((c) => ({
      ...c,
      alreadyHeldByOtherHand: c.alreadyHeldByOtherHand || (rightHeld !== null && c.id === rightHeld),
    }));
    const leftSnap = this.leftMachine.update(extracted.left, leftCandidates, timestampMs);

    const leftHeld = this.leftMachine.getHeldObjectId();
    const rightCandidates = candidatesByHand.right.map((c) => ({
      ...c,
      alreadyHeldByOtherHand: c.alreadyHeldByOtherHand || (leftHeld !== null && c.id === leftHeld),
    }));
    const rightSnap = this.rightMachine.update(extracted.right, rightCandidates, timestampMs);

    return {
      timestampMs,
      inferenceMs,
      fps: Math.round(this.smoothedFps * 10) / 10,
      source,
      left: leftSnap,
      right: rightSnap,
    };
  }
}
