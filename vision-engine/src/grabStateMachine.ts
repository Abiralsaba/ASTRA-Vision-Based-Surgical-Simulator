import { computeRelativeWristTwist } from './features';
import { StabilizedScalarChannel, StabilizedVec3Channel } from './filters';
import type {
  CalibrationProfile,
  ExtractedHandFeatures,
  GestureIntent,
  HandInteractionSnapshot,
  Handedness,
  HoverCandidate,
  InteractionState,
  SurgicalInstrumentType,
  Vec3,
} from './types';

export interface GrabMachineOptions {
  grabConfirmMs: number;
  releaseConfirmMs: number;
  trackingGraceMs: number;
  reacquireConfirmMs: number;
  minConfidence: number;
  manipulateThreshold: number;
}

const DEFAULT_OPTIONS: GrabMachineOptions = {
  grabConfirmMs: 60,
  releaseConfirmMs: 50,
  trackingGraceMs: 180,
  reacquireConfirmMs: 110,
  minConfidence: 0.62,
  manipulateThreshold: 0.0045,
};

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/**
 * Deterministic 8-state grab & surgical instrument interaction controller for one hand.
 * Enforces hysteresis, temporal confirmation, strict object ownership, offset preservation,
 * instrument-specific deliberate activation, and safe freeze on tracking loss.
 */
export class HandGrabStateMachine {
  readonly side: Handedness;
  private calibration: CalibrationProfile;
  private readonly opts: GrabMachineOptions;
  private instrument: SurgicalInstrumentType = 'forceps';

  private state: InteractionState = 'IDLE';
  private previousState: InteractionState = 'IDLE';
  private hoveredObjectId: string | null = null;
  private candidateObjectId: string | null = null;
  private heldObjectId: string | null = null;
  private grabOffset: Vec3 = { x: 0, y: 0, z: 0 };

  private candidateStartMs: number | null = null;
  private releaseStartMs: number | null = null;
  private lastValidTrackMs: number | null = null;
  private reacquireStartMs: number | null = null;
  private lastTimestampMs: number | null = null;
  private lastWorldPos: Vec3 = { x: 0, y: 0, z: 0 };
  private lastWristRoll = 0;
  private lastJawOpen = 1;
  private lastPinchRatio = 0.72;
  private lastRelativeDepth = 0;
  private lastCursorNdc = { x: 0, y: 0 };

  private posFilter: StabilizedVec3Channel;
  private pinchFilter: StabilizedScalarChannel;
  private rollFilter: StabilizedScalarChannel;
  private depthFilter: StabilizedScalarChannel;

  constructor(
    side: Handedness,
    calibration: CalibrationProfile,
    options: Partial<GrabMachineOptions> = {}
  ) {
    this.side = side;
    this.calibration = calibration;
    this.opts = { ...DEFAULT_OPTIONS, ...options };
    const defaultX = side === 'left' ? -0.18 : 0.18;
    this.lastWorldPos = { x: defaultX, y: 0.05, z: 0 };

    this.posFilter = new StabilizedVec3Channel({
      algorithm: calibration.filterAlgorithm,
      baseDeadband: 0.0025,
      maxOutlierJump: 0.24,
      maxVelocity: 2.8,
      oneEuro: { minCutoff: 1.8, beta: 0.12, dCutoff: 1.0 },
    });
    this.posFilter.reset(this.lastWorldPos);

    this.pinchFilter = new StabilizedScalarChannel({
      algorithm: calibration.filterAlgorithm,
      baseDeadband: 0.003,
      maxOutlierJump: 1.5,
      maxVelocity: 35.0,
      oneEuro: { minCutoff: 8.5, beta: 2.8, dCutoff: 1.0 },
    });

    this.rollFilter = new StabilizedScalarChannel({
      algorithm: calibration.filterAlgorithm,
      baseDeadband: 0.015,
      maxOutlierJump: 1.4,
      maxVelocity: 7.5,
      oneEuro: { minCutoff: 1.7, beta: 0.1, dCutoff: 1.0 },
    });

    this.depthFilter = new StabilizedScalarChannel({
      algorithm: calibration.filterAlgorithm,
      baseDeadband: 0.012,
      maxOutlierJump: 0.45,
      maxVelocity: 3.5,
      oneEuro: { minCutoff: 1.2, beta: 0.08, dCutoff: 1.0 },
    });
  }

  setCalibration(calibration: CalibrationProfile): void {
    this.calibration = calibration;
    this.posFilter.setAlgorithm(calibration.filterAlgorithm);
    this.pinchFilter.setAlgorithm(calibration.filterAlgorithm);
    this.rollFilter.setAlgorithm(calibration.filterAlgorithm);
    this.depthFilter.setAlgorithm(calibration.filterAlgorithm);
  }

  setInstrument(instrument: SurgicalInstrumentType): void {
    this.instrument = instrument;
  }

  getHeldObjectId(): string | null {
    return this.heldObjectId;
  }

  getState(): InteractionState {
    return this.state;
  }

  /**
   * Explicitly force-releases any currently held object (e.g., on task reset or atomic handoff).
   */
  forceRelease(): void {
    this.heldObjectId = null;
    this.candidateObjectId = null;
    this.grabOffset = { x: 0, y: 0, z: 0 };
    this.candidateStartMs = null;
    this.releaseStartMs = null;
    if (this.state !== 'TRACKING_LOST') {
      this.transition('IDLE');
    }
  }

  /**
   * Explicitly assigns ownership of an object (used for verified bimanual handoffs).
   */
  assignOwnership(objectId: string, objectPosition: Vec3): void {
    this.heldObjectId = objectId;
    this.hoveredObjectId = objectId;
    this.grabOffset = {
      x: objectPosition.x - this.lastWorldPos.x,
      y: objectPosition.y - this.lastWorldPos.y,
      z: objectPosition.z - this.lastWorldPos.z,
    };
    this.transition('HOLDING');
  }

  private transition(next: InteractionState): void {
    this.previousState = this.state;
    this.state = next;
  }

  private selectBestHover(candidates: HoverCandidate[]): HoverCandidate | null {
    const valid = candidates.filter((c) => c.selectable && !c.alreadyHeldByOtherHand);
    if (valid.length === 0) return null;
    valid.sort((a, b) => {
      if (b.priority !== a.priority) return b.priority - a.priority;
      if (Math.abs(a.distance - b.distance) > 1e-4) return a.distance - b.distance;
      return a.id.localeCompare(b.id);
    });
    return valid[0];
  }

  /**
   * Advances the interaction state machine by one frame.
   * @param features Raw extracted features for this hand, or null if hand is not visible.
   * @param candidates Selectable 3D targets identified under the raycast / tip proximity volume.
   * @param timestampMs Monotonic frame timestamp in milliseconds.
   */
  update(
    features: ExtractedHandFeatures | null,
    candidates: HoverCandidate[],
    timestampMs: number
  ): HandInteractionSnapshot {
    const dt =
      this.lastTimestampMs === null
        ? 1 / 60
        : Math.min(Math.max((timestampMs - this.lastTimestampMs) / 1000, 1 / 240), 0.1);
    this.lastTimestampMs = timestampMs;

    const handCal = this.calibration.hands[this.side];
    const bounds = this.calibration.workspaceBounds;

    // 1. Handle missing or low-confidence tracking safely
    const validTrack = Boolean(features && features.confidence >= this.opts.minConfidence);
    if (!validTrack || !features) {
      this.reacquireStartMs = null;
      const lostMs = this.lastValidTrackMs === null ? this.opts.trackingGraceMs + 1 : timestampMs - this.lastValidTrackMs;

      if (lostMs >= this.opts.trackingGraceMs) {
        if (this.state !== 'TRACKING_LOST') {
          this.transition('TRACKING_LOST');
        }
        this.candidateStartMs = null;
        this.releaseStartMs = null;
      }

      return {
        side: this.side,
        timestampMs,
        state: this.state,
        previousState: this.previousState,
        cursorNdc: { ...this.lastCursorNdc },
        worldPosition: { ...this.lastWorldPos },
        relativeDepth: this.lastRelativeDepth,
        wristRollRad: this.lastWristRoll,
        jawOpen: this.lastJawOpen,
        pinchRatio: this.lastPinchRatio,
        gesture: 'none',
        instrumentActionActive: false, // ALWAYS disarm blades/tools during tracking loss
        hoveredObjectId: this.heldObjectId ? null : this.hoveredObjectId,
        heldObjectId: this.heldObjectId,
        grabOffset: { ...this.grabOffset },
        confidence: features?.confidence ?? 0,
        trackingLostMs: lostMs,
        isFrozen: this.state === 'TRACKING_LOST',
        landmarks: [],
      };
    }

    // 2. Stable reacquisition gate when returning from TRACKING_LOST
    this.lastValidTrackMs = timestampMs;
    if (this.state === 'TRACKING_LOST') {
      if (this.reacquireStartMs === null) {
        this.reacquireStartMs = timestampMs;
      }
      if (timestampMs - this.reacquireStartMs < this.opts.reacquireConfirmMs) {
        return {
          side: this.side,
          timestampMs,
          state: 'TRACKING_LOST',
          previousState: this.previousState,
          cursorNdc: { ...this.lastCursorNdc },
          worldPosition: { ...this.lastWorldPos },
          relativeDepth: this.lastRelativeDepth,
          wristRollRad: this.lastWristRoll,
          jawOpen: this.lastJawOpen,
          pinchRatio: this.lastPinchRatio,
          gesture: 'none',
          instrumentActionActive: false,
          hoveredObjectId: null,
          heldObjectId: this.heldObjectId,
          grabOffset: { ...this.grabOffset },
          confidence: features.confidence,
          trackingLostMs: 0,
          isFrozen: true,
          landmarks: features.landmarks,
        };
      }
      // Recover cleanly into HOLDING (if ownership retained) or IDLE
      this.transition(this.heldObjectId ? 'HOLDING' : 'IDLE');
      this.reacquireStartMs = null;
    }

    // 3. Map decoupled palm features into normalized cursor, calibrated 3D workspace, depth & roll
    const sens = this.calibration.sensitivity;
    const dx = (features.palmCenter.x - handCal.homePalm.x) * 2.4 * sens;
    const dy = -(features.palmCenter.y - handCal.homePalm.y) * 2.4 * sens;
    // Apparent scale relative depth proxy: larger apparent hand -> closer (+Z), smaller -> deeper (-Z)
    const rawRelDepth = clamp(
      ((features.apparentScale / Math.max(handCal.neutralScale, 0.04)) - 1) *
        2.6 *
        this.calibration.depthSensitivity,
      -1,
      1
    );
    const filteredDepth = this.depthFilter.update(rawRelDepth, dt);

    const ndcX = clamp((features.palmCenter.x - 0.5) * 2, -1, 1);
    const ndcY = clamp(-(features.palmCenter.y - 0.5) * 2, -1, 1);

    const midX = 0.5 * (bounds.xMin + bounds.xMax);
    const halfX = 0.5 * (bounds.xMax - bounds.xMin);
    const midY = 0.5 * (bounds.yMin + bounds.yMax);
    const halfY = 0.5 * (bounds.yMax - bounds.yMin);
    const midZ = 0.5 * (bounds.zMin + bounds.zMax);
    const halfZ = 0.5 * (bounds.zMax - bounds.zMin);

    // Home palm maps directly to calibrated center without arbitrary static bias
    const rawWorld: Vec3 = {
      x: clamp(midX + dx * halfX, bounds.xMin, bounds.xMax),
      y: clamp(midY + dy * halfY, bounds.yMin, bounds.yMax),
      z: clamp(midZ + filteredDepth * halfZ, bounds.zMin, bounds.zMax),
    };

    const filteredWorld = this.posFilter.update(rawWorld, dt);
    const moveStep = Math.hypot(
      filteredWorld.x - this.lastWorldPos.x,
      filteredWorld.y - this.lastWorldPos.y,
      filteredWorld.z - this.lastWorldPos.z
    );

    const rawRoll = computeRelativeWristTwist(handCal.neutralFrame, features.palmFrame);
    const filteredRoll = clamp(this.rollFilter.update(rawRoll, dt), -Math.PI, Math.PI);

    const filteredPinch = this.pinchFilter.update(features.normalizedPinchRatio, dt);
    const pinchSpan = Math.max(0.12, handCal.openPinchRatio - handCal.closedPinchRatio);
    const jawOpen = clamp((filteredPinch - handCal.closedPinchRatio) / pinchSpan, 0, 1);

    const pinchClosed = filteredPinch <= handCal.pinchActivateThreshold;
    const pinchReleased = filteredPinch >= handCal.pinchReleaseThreshold;

    // 4. Advance the 8-state interaction state machine
    if (this.state === 'RELEASING') {
      this.transition('IDLE');
    }

    if (this.heldObjectId) {
      // OWNERSHIP LOCKED: never switch objects while holding!
      this.hoveredObjectId = null;
      if (this.state === 'GRABBING') {
        this.transition('HOLDING');
      }

      if (pinchReleased) {
        if (this.releaseStartMs === null) {
          this.releaseStartMs = timestampMs;
        }
        if (timestampMs - this.releaseStartMs >= this.opts.releaseConfirmMs) {
          this.heldObjectId = null;
          this.grabOffset = { x: 0, y: 0, z: 0 };
          this.releaseStartMs = null;
          this.transition('RELEASING');
        }
      } else {
        this.releaseStartMs = null;
        if (moveStep >= this.opts.manipulateThreshold) {
          if (this.state !== 'MANIPULATING') this.transition('MANIPULATING');
        } else if (this.state !== 'HOLDING') {
          this.transition('HOLDING');
        }
      }
    } else {
      // NO HELD OBJECT: evaluate hover candidates and grab transitions
      const best = this.selectBestHover(candidates);
      this.hoveredObjectId = best?.id ?? null;

      if (best) {
        if (this.state === 'IDLE') {
          this.transition('HOVERING');
        }

        if (pinchClosed) {
          if (this.state !== 'GRAB_CANDIDATE' || this.candidateObjectId !== best.id) {
            this.candidateObjectId = best.id;
            this.candidateStartMs = timestampMs;
            this.transition('GRAB_CANDIDATE');
          } else if (
            this.candidateStartMs !== null &&
            timestampMs - this.candidateStartMs >= this.opts.grabConfirmMs
          ) {
            // Confirm grab, lock strict ownership, capture contact offset
            this.heldObjectId = best.id;
            this.grabOffset = {
              x: best.position.x - filteredWorld.x,
              y: best.position.y - filteredWorld.y,
              z: best.position.z - filteredWorld.z,
            };
            this.candidateObjectId = null;
            this.candidateStartMs = null;
            this.transition('GRABBING');
          }
        } else {
          this.candidateObjectId = null;
          this.candidateStartMs = null;
          if (this.state !== 'HOVERING') {
            this.transition('HOVERING');
          }
        }
      } else {
        this.candidateObjectId = null;
        this.candidateStartMs = null;
        if (this.state !== 'IDLE') {
          this.transition('IDLE');
        }
      }
    }

    // 5. Instrument-specific deliberate gesture activation
    const gesture = this.classifyGesture(features, pinchClosed, pinchReleased);
    const instrumentActionActive = this.evaluateInstrumentAction(
      features,
      pinchClosed,
      jawOpen
    );

    this.lastWorldPos = filteredWorld;
    this.lastWristRoll = filteredRoll;
    this.lastJawOpen = jawOpen;
    this.lastPinchRatio = filteredPinch;
    this.lastRelativeDepth = filteredDepth;
    this.lastCursorNdc = { x: ndcX, y: ndcY };

    return {
      side: this.side,
      timestampMs,
      state: this.state,
      previousState: this.previousState,
      cursorNdc: { x: ndcX, y: ndcY },
      worldPosition: filteredWorld,
      relativeDepth: filteredDepth,
      wristRollRad: filteredRoll,
      jawOpen,
      pinchRatio: filteredPinch,
      gesture,
      instrumentActionActive,
      hoveredObjectId: this.hoveredObjectId,
      heldObjectId: this.heldObjectId,
      grabOffset: { ...this.grabOffset },
      confidence: features.confidence,
      trackingLostMs: 0,
      isFrozen: false,
      landmarks: features.landmarks,
    };
  }

  private classifyGesture(
    features: ExtractedHandFeatures,
    pinchClosed: boolean,
    pinchReleased: boolean
  ): GestureIntent {
    if (this.instrument === 'scissors' && features.fingers.isScissorGesture) {
      return 'scissor_cut';
    }
    if (pinchClosed || this.heldObjectId !== null) return 'pinch_grab';
    if (features.fingers.isPointing) return 'pointing';
    if (pinchReleased && features.fingers.isOpenPalm) return 'open_release';
    return 'none';
  }

  private evaluateInstrumentAction(
    features: ExtractedHandFeatures,
    pinchClosed: boolean,
    jawOpen: number
  ): boolean {
    if (features.confidence < this.opts.minConfidence) return false;
    switch (this.instrument) {
      case 'forceps':
      case 'needle_holder':
        return pinchClosed || jawOpen <= 0.28 || this.heldObjectId !== null;
      case 'scissors':
        // Dedicated scissor gesture OR deliberate tight pinch
        return features.fingers.isScissorGesture || jawOpen <= 0.16;
      case 'scalpel':
        // Deliberate pinch-engage required to activate cutting edge
        return pinchClosed && jawOpen <= 0.24;
      case 'probe':
        return features.fingers.isPointing || pinchClosed;
      default:
        return false;
    }
  }
}
