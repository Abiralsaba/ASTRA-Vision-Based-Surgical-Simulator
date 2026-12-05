export type Handedness = 'left' | 'right';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Landmark3D {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export interface RawHandDetection {
  /** Detector handedness label before mirror correction ('Left' | 'Right') */
  label: 'Left' | 'Right';
  /** Detection confidence score in [0, 1] */
  score: number;
  /** 21 normalized MediaPipe landmarks */
  landmarks: Landmark3D[];
}

export interface PalmFrame {
  longitudinal: Vec3;
  transverse: Vec3;
  normal: Vec3;
}

export interface FingerStates {
  thumbExtended: boolean;
  indexExtended: boolean;
  middleExtended: boolean;
  ringExtended: boolean;
  pinkyExtended: boolean;
  indexCurl: number;
  middleCurl: number;
  ringCurl: number;
  pinkyCurl: number;
  isPointing: boolean;
  isOpenPalm: boolean;
  isScissorGesture: boolean;
}

export interface ExtractedHandFeatures {
  side: Handedness;
  timestampMs: number;
  confidence: number;
  /** Weighted palm anchor (wrist + 4 MCPs) immune to fingertip pinch drift */
  palmCenter: Vec2;
  /** Index fingertip normalized screen position */
  indexTip: Vec2;
  /** Thumb tip normalized screen position */
  thumbTip: Vec2;
  /** Aspect-corrected 7-pair median palm scale (monocular relative depth proxy) */
  apparentScale: number;
  /** Orthonormal palm orientation basis */
  palmFrame: PalmFrame;
  /** Pinch distance normalized by apparentScale */
  normalizedPinchRatio: number;
  /** Raw 2D pinch distance in normalized coordinates */
  rawPinchDistance: number;
  /** Finger extension/curl classifications */
  fingers: FingerStates;
  /** True when all 21 landmarks sit comfortably inside the camera frame */
  framingValid: boolean;
  /** True when apparentScale sits within safe working distance bounds */
  scaleValid: boolean;
  /** Explicit distance guidance for calibration UX */
  scaleStatus: 'optimal' | 'too_close' | 'too_far';
  /** Full 21 landmarks retained for local skeleton overlay rendering */
  landmarks: Landmark3D[];
}

export type FilterAlgorithm = 'one_euro' | 'ema' | 'kalman';

export interface HandCalibrationData {
  homePalm: Vec2;
  neutralScale: number;
  neutralFrame: PalmFrame;
  openPinchRatio: number;
  closedPinchRatio: number;
  pinchActivateThreshold: number;
  pinchReleaseThreshold: number;
}

export interface CalibrationProfile {
  version: number;
  calibratedAt: string;
  sensitivity: number;
  depthSensitivity: number;
  filterAlgorithm: FilterAlgorithm;
  workspaceBounds: {
    xMin: number;
    xMax: number;
    yMin: number;
    yMax: number;
    zMin: number;
    zMax: number;
  };
  hands: Record<Handedness, HandCalibrationData>;
}

export type InteractionState =
  | 'IDLE'
  | 'HOVERING'
  | 'GRAB_CANDIDATE'
  | 'GRABBING'
  | 'HOLDING'
  | 'MANIPULATING'
  | 'RELEASING'
  | 'TRACKING_LOST';

export type SurgicalInstrumentType =
  | 'forceps'
  | 'scissors'
  | 'scalpel'
  | 'needle_holder'
  | 'probe';

export type GestureIntent =
  | 'none'
  | 'pointing'
  | 'pinch_grab'
  | 'scissor_cut'
  | 'open_release';

export interface HoverCandidate {
  id: string;
  position: Vec3;
  distance: number;
  priority: number;
  selectable: boolean;
  alreadyHeldByOtherHand?: boolean;
}

export interface HandInteractionSnapshot {
  side: Handedness;
  timestampMs: number;
  state: InteractionState;
  previousState: InteractionState;
  /** Normalized cursor position in [-1, 1] screen NDC space */
  cursorNdc: Vec2;
  /** Filtered workspace position in simulation meters/units */
  worldPosition: Vec3;
  /** Calibrated relative depth delta in [-1, 1] (monocular scale proxy) */
  relativeDepth: number;
  /** Filtered axial wrist rotation in radians relative to neutral calibration */
  wristRollRad: number;
  /** Calibrated jaw openness in [0, 1] where 0 = fully pinched, 1 = fully open */
  jawOpen: number;
  /** Normalized pinch ratio */
  pinchRatio: number;
  /** Current classified gesture intent */
  gesture: GestureIntent;
  /** True only when the selected instrument's deliberate action is armed & active */
  instrumentActionActive: boolean;
  /** Currently hovered target ID (when IDLE / HOVERING / GRAB_CANDIDATE) */
  hoveredObjectId: string | null;
  /** Strictly owned grabbed object ID */
  heldObjectId: string | null;
  /** Offset from cursor to object center captured at GRABBING transition */
  grabOffset: Vec3;
  /** Detection confidence in [0, 1] */
  confidence: number;
  /** Milliseconds since last valid tracking frame */
  trackingLostMs: number;
  /** True when the instrument must remain safely frozen due to tracking loss */
  isFrozen: boolean;
  /** Raw landmarks for local HUD visualization */
  landmarks: Landmark3D[];
}

export interface VisionPipelineFrame {
  timestampMs: number;
  inferenceMs: number;
  fps: number;
  source: 'webcam' | 'synthetic';
  left: HandInteractionSnapshot;
  right: HandInteractionSnapshot;
}

export type CalibrationStep =
  | 'CAMERA_CHECK'
  | 'NEUTRAL_POSE'
  | 'PINCH_POSE'
  | 'SENSITIVITY_CHECK'
  | 'COMPLETE';

export interface CalibrationWizardState {
  step: CalibrationStep;
  progress: number;
  instruction: string;
  statusMessage: string;
  leftDetected: boolean;
  rightDetected: boolean;
  framingOk: boolean;
  scaleStatus: 'optimal' | 'too_close' | 'too_far';
  livePinchRatio: number | null;
  liveScale: number | null;
  lightingScore: number;
  stableHoldMs: number;
  requiredHoldMs: number;
  profile: CalibrationProfile | null;
}
