import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment } from '@react-three/drei';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Cpu,
  Crosshair,
  Eye,
  Flag,
  Hand,
  HelpCircle,
  Layers,
  Maximize2,
  Minimize2,
  MousePointer2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Sliders,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import {
  DualHandVisionPipeline,
  buildSyntheticHandDetection,
  type HandInteractionSnapshot,
  type Landmark3D,
  type SurgicalInstrumentType,
} from '@astra/vision-engine';
import {
  AnatomyLabEngine,
  CabgBypassEngine,
  CoronaryMappingEngine,
  DeformableTissueEngine,
  ForeignBodyExtractionEngine,
  IncisionPrecisionEngine,
  InstrumentPickPlaceEngine,
  LaparoscopicPegTransferEngine,
  NeedleManipulationEngine,
  SessionAssessmentRecorder,
  SofaHybridSoftBodyAdapter,
  computeFulcrumPose,
  createNeutralFulcrumJoints,
  getModuleById,
  solveFulcrumIK,
  stepFulcrumJoints,
  type AnatomyLabState,
  type CabgBypassState,
  type CoronaryMappingState,
  type DeformableTissueModuleState,
  type ForeignBodyState,
  type FulcrumJointState,
  type FulcrumPoseResult,
  type IncisionTrainerState,
  type NeedleManipulationState,
  type OrganAssemblyId,
  type PegTransferState,
  type PickPlaceState,
  type TrainingMode,
} from '@astra/simulation-engine';
import { useHandTracking } from '../hooks/useHandTracking';
import { useSimulatorShortcuts } from '../hooks/useSimulatorShortcuts';
import { surgicalAudio } from '../services/surgicalAudio';
import { HandOverlayCanvas } from '../components/vision/HandOverlayCanvas';
import { GestureGuideModal } from '../components/simulator/GestureGuideModal';
import { CardiacMonitorHUD } from '../components/simulator/CardiacMonitorHUD';
import { PickPlaceScene3D } from '../components/simulator/modules/PickPlaceScene3D';
import { PegTransferScene3D } from '../components/simulator/modules/PegTransferScene3D';
import { IncisionScene3D } from '../components/simulator/modules/IncisionScene3D';
import { AnatomyLabScene3D } from '../components/simulator/modules/AnatomyLabScene3D';
import { DeformableTissueScene3D } from '../components/simulator/modules/DeformableTissueScene3D';
import { ForeignBodyScene3D } from '../components/simulator/modules/ForeignBodyScene3D';
import { NeedleManipulationScene3D } from '../components/simulator/modules/NeedleManipulationScene3D';
import { CabgBypassScene3D } from '../components/simulator/modules/CabgBypassScene3D';
import { CoronaryMappingScene3D } from '../components/simulator/modules/CoronaryMappingScene3D';
import { useAstraStore } from '../store/useAstraStore';

const INSTRUMENT_TRAY: Array<{ type: SurgicalInstrumentType; label: string }> = [
  { type: 'forceps', label: 'Forceps' },
  { type: 'scalpel', label: 'Scalpel' },
  { type: 'scissors', label: 'Scissors' },
  { type: 'needle_holder', label: 'Needle Driver' },
  { type: 'probe', label: 'Probe' },
];

function createInitialHand(side: 'left' | 'right'): HandInteractionSnapshot {
  return {
    side,
    timestampMs: 0,
    state: 'IDLE',
    previousState: 'IDLE',
    cursorNdc: { x: 0, y: 0 },
    worldPosition: { x: side === 'left' ? -0.18 : 0.18, y: 0.1, z: 0 },
    relativeDepth: 0,
    wristRollRad: 0,
    jawOpen: 0.85,
    pinchRatio: 0.72,
    gesture: 'none',
    instrumentActionActive: false,
    hoveredObjectId: null,
    heldObjectId: null,
    grabOffset: { x: 0, y: 0, z: 0 },
    confidence: 0,
    trackingLostMs: 0,
    isFrozen: false,
    landmarks: [],
  };
}

interface PointerFallbackState {
  active: boolean;
  rightX: number;
  rightY: number;
  rightDepth: number;
  rightPinch: boolean;
  rightRoll: number;
  leftX: number;
  leftY: number;
  leftDepth: number;
  leftPinch: boolean;
  shiftLeftMode: boolean;
}

/**
 * Inside-Canvas 60 FPS tick driver synchronizing vision input, physics engines, and FPS telemetry.
 */
function SimFrameDriver({
  paused,
  onTick,
}: {
  paused: boolean;
  onTick: (dt: number, nowMs: number) => void;
}) {
  useFrame((_, delta) => {
    if (!paused) {
      onTick(Math.min(delta, 0.05), performance.now());
    }
  });
  return null;
}

export function SimulatorPage() {
  const { moduleId = 'basic-pick-place' } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const mod = getModuleById(moduleId);
  const mode = (searchParams.get('mode') as TrainingMode) || 'guided';

  const { calibration, setCalibration, recordCompletedReport } = useAstraStore();
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [displayMode, setDisplayMode] = useState<'full3d' | 'overlay'>('full3d');
  const [paused, setPaused] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activeInstrument, setActiveInstrument] = useState<SurgicalInstrumentType>(
    mod?.instruments[0]?.type ?? 'forceps'
  );
  const [inputMode, setInputMode] = useState<'webcam' | 'pointer_fallback'>('webcam');
  const [sofaConnected, setSofaConnected] = useState(false);
  const [sofaInfo, setSofaInfo] = useState('Browser XPBD (60 FPS Local)');
  const [audioMuted, setAudioMuted] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  // Webcam & MediaPipe Web Worker tracking
  const { videoRef, streamRef, latestRef, telemetry, retryCamera } = useHandTracking(
    inputMode === 'webcam'
  );
  const pipVideoRef = useRef<HTMLVideoElement | null>(null);

  // Pointer fallback ref (explicitly badged when webcam is unavailable or user toggles fallback)
  const pointerRef = useRef<PointerFallbackState>({
    active: false,
    rightX: 0.66,
    rightY: 0.55,
    rightDepth: 0.155,
    rightPinch: false,
    rightRoll: 0,
    leftX: 0.34,
    leftY: 0.55,
    leftDepth: 0.155,
    leftPinch: false,
    shiftLeftMode: false,
  });

  // Vision pipeline & deterministic module engines
  const pipelineRef = useRef<DualHandVisionPipeline>(
    new DualHandVisionPipeline({ calibration, mirrored: true })
  );
  const pickPlaceRef = useRef(new InstrumentPickPlaceEngine());
  const pegTransferRef = useRef(new LaparoscopicPegTransferEngine());
  const incisionRef = useRef(new IncisionPrecisionEngine());
  const anatomyRef = useRef(new AnatomyLabEngine('heart', mode !== 'practice'));
  const sofaAdapterRef = useRef(
    new SofaHybridSoftBodyAdapter(import.meta.env.VITE_SOFA_WS_URL || 'ws://127.0.0.1:8765')
  );
  const deformableRef = useRef(new DeformableTissueEngine(sofaAdapterRef.current));
  const foreignBodyRef = useRef(new ForeignBodyExtractionEngine());
  const needleRef = useRef(new NeedleManipulationEngine());
  const cabgRef = useRef(new CabgBypassEngine());
  const coronaryRef = useRef(new CoronaryMappingEngine());
  const prevAudioSnapRef = useRef({ completed: 0, errors: 0, complete: false });

  const leftJointsRef = useRef<FulcrumJointState>(createNeutralFulcrumJoints('left'));
  const rightJointsRef = useRef<FulcrumJointState>(createNeutralFulcrumJoints('right'));

  const createRecorder = useCallback(() => {
    const totalObjectives =
      moduleId === 'basic-pick-place'
        ? 4
        : moduleId === 'lap-peg-transfer'
          ? 6
          : moduleId === 'gen-incision-precision' || moduleId === 'cardio-cabg-anastomosis'
            ? 10
            : moduleId === 'cardio-vessel-id'
              ? 8
              : moduleId === 'cardio-anatomy-lab' || moduleId === 'basic-needle-manipulation'
                ? 5
                : 3;

    const rec = new SessionAssessmentRecorder({
      moduleId,
      mode,
      weights: mod?.defaultWeights ?? {
        accuracy: 0.3,
        timeEfficiency: 0.15,
        stability: 0.2,
        safety: 0.15,
        completion: 0.2,
      },
      targetTimeSeconds: mod?.targetTimeSeconds ?? 120,
      totalObjectives,
      optimalPathLengthM: moduleId === 'gen-incision-precision' ? 0.62 : 1.5,
    });
    rec.start(performance.now());
    return rec;
  }, [moduleId, mode, mod]);

  const recorderRef = useRef<SessionAssessmentRecorder>(createRecorder());

  // Renderable snapshots (throttled cleanly for React UI HUD without bogging WebGL)
  const [hands, setHands] = useState<{ left: HandInteractionSnapshot; right: HandInteractionSnapshot }>({
    left: createInitialHand('left'),
    right: createInitialHand('right'),
  });
  const handsRef = useRef(hands);
  const [pickState, setPickState] = useState<PickPlaceState>(() => pickPlaceRef.current.getState());
  const [pegState, setPegState] = useState<PegTransferState>(() => pegTransferRef.current.getState());
  const [fulcrumPoses, setFulcrumPoses] = useState<{ left: FulcrumPoseResult; right: FulcrumPoseResult }>(() => ({
    left: computeFulcrumPose('left', leftJointsRef.current),
    right: computeFulcrumPose('right', rightJointsRef.current),
  }));
  const [incisionState, setIncisionState] = useState<IncisionTrainerState>(() => incisionRef.current.getState());
  const [anatomyState, setAnatomyState] = useState<AnatomyLabState>(() => anatomyRef.current.getState());
  const [deformState, setDeformState] = useState<DeformableTissueModuleState>(() =>
    deformableRef.current.getState()
  );
  const [foreignState, setForeignState] = useState<ForeignBodyState>(() =>
    foreignBodyRef.current.getState()
  );
  const [needleState, setNeedleState] = useState<NeedleManipulationState>(() =>
    needleRef.current.getState()
  );
  const [cabgState, setCabgState] = useState<CabgBypassState>(() => cabgRef.current.getState());
  const [coronaryState, setCoronaryState] = useState<CoronaryMappingState>(() =>
    coronaryRef.current.getState()
  );

  const [hudStats, setHudStats] = useState({
    elapsedSec: 0,
    errors: 0,
    renderFps: 60,
    completed: 0,
    total: 4,
    complete: false,
    message: 'Move hands into view to engage virtual instruments.',
  });
  const [overlayLandmarks, setOverlayLandmarks] = useState<{ left: Landmark3D[]; right: Landmark3D[] }>({
    left: [],
    right: [],
  });

  const fpsAggRef = useRef({ frames: 0, start: performance.now(), value: 60 });
  const hudSyncRef = useRef(0);
  const finishingRef = useRef(false);

  useEffect(() => {
    if (displayMode === 'full3d' && inputMode === 'webcam' && pipVideoRef.current && streamRef.current) {
      if (pipVideoRef.current.srcObject !== streamRef.current) {
        pipVideoRef.current.srcObject = streamRef.current;
        void pipVideoRef.current.play().catch(() => {});
      }
    }
  }, [displayMode, inputMode, telemetry.cameraStatus, streamRef]);

  // Sync calibration, aspect ratio & instrument selection into vision pipeline
  useEffect(() => {
    pipelineRef.current.setCalibration(calibration);
  }, [calibration]);

  useEffect(() => {
    pipelineRef.current.setAspectRatio(telemetry.videoAspect);
  }, [telemetry.videoAspect]);

  // One-click Re-Center Hands directly inside the Operating Room
  const handleQuickRecenter = useCallback(() => {
    const raw = pipelineRef.current.extractRawFeatures(latestRef.current.detections, performance.now());
    if (!raw.left && !raw.right) return;
    const updated = {
      ...calibration,
      calibratedAt: new Date().toISOString(),
      hands: {
        left: raw.left
          ? {
              ...calibration.hands.left,
              homePalm: { ...raw.left.palmCenter },
              neutralScale: raw.left.apparentScale,
              neutralFrame: raw.left.palmFrame,
            }
          : calibration.hands.left,
        right: raw.right
          ? {
              ...calibration.hands.right,
              homePalm: { ...raw.right.palmCenter },
              neutralScale: raw.right.apparentScale,
              neutralFrame: raw.right.palmFrame,
            }
          : calibration.hands.right,
      },
    };
    setCalibration(updated);
    surgicalAudio.playObjectiveChime();
  }, [calibration, latestRef, setCalibration]);

  useEffect(() => {
    pipelineRef.current.setInstrument('left', activeInstrument);
    pipelineRef.current.setInstrument('right', activeInstrument);
  }, [activeInstrument]);

  // Reset cleanly whenever moduleId or mode changes
  const handleRestart = useCallback(() => {
    finishingRef.current = false;
    pipelineRef.current.resetOwnership();
    pickPlaceRef.current.reset();
    pegTransferRef.current.reset();
    incisionRef.current.reset();
    anatomyRef.current.setOrgan('heart', mode !== 'practice');
    deformableRef.current.reset();
    foreignBodyRef.current.reset();
    needleRef.current.reset();
    cabgRef.current.reset();
    coronaryRef.current.reset();
    prevAudioSnapRef.current = { completed: 0, errors: 0, complete: false };
    leftJointsRef.current = createNeutralFulcrumJoints('left');
    rightJointsRef.current = createNeutralFulcrumJoints('right');
    recorderRef.current = createRecorder();
    setPickState(pickPlaceRef.current.getState());
    setPegState(pegTransferRef.current.getState());
    setIncisionState(incisionRef.current.getState());
    setAnatomyState(anatomyRef.current.getState());
    setDeformState(deformableRef.current.getState());
    setForeignState(foreignBodyRef.current.getState());
    setNeedleState(needleRef.current.getState());
    setCabgState(cabgRef.current.getState());
    setCoronaryState(coronaryRef.current.getState());
    setPaused(false);
  }, [createRecorder, mode]);

  useEffect(() => {
    handleRestart();
    setActiveInstrument(mod?.instruments[0]?.type ?? 'forceps');
    return () => {
      sofaAdapterRef.current.disconnect();
    };
  }, [moduleId, mode]);

  // Keyboard shortcuts for pause & pointer fallback pinch/roll
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPaused((p) => !p);
      if (e.code === 'Space' && inputMode === 'pointer_fallback') {
        e.preventDefault();
        if (pointerRef.current.shiftLeftMode) pointerRef.current.leftPinch = true;
        else pointerRef.current.rightPinch = true;
      }
      if (e.key === 'Shift') pointerRef.current.shiftLeftMode = true;
      if (e.key.toLowerCase() === 'q') pointerRef.current.rightRoll -= 0.18;
      if (e.key.toLowerCase() === 'e') pointerRef.current.rightRoll += 0.18;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        pointerRef.current.rightPinch = false;
        pointerRef.current.leftPinch = false;
      }
      if (e.key === 'Shift') pointerRef.current.shiftLeftMode = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [inputMode]);

  const handleFinishSession = useCallback(async () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    const report = recorderRef.current.finalize(performance.now());
    const sessionId = await recordCompletedReport(report);
    navigate(`/results/${sessionId}`);
  }, [navigate, recordCompletedReport]);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement && containerRef.current) {
      void containerRef.current.requestFullscreen();
      setIsFullscreen(true);
    } else if (document.fullscreenElement) {
      void document.exitFullscreen();
      setIsFullscreen(false);
    }
  }, []);

  const toggleMute = useCallback(() => {
    setAudioMuted((prev) => {
      const next = !prev;
      surgicalAudio.setMuted(next);
      return next;
    });
  }, []);

  useSimulatorShortcuts(
    useMemo(
      () => ({
        onTogglePause: () => {
          setPaused((p) => {
            recorderRef.current.setPaused(!p);
            return !p;
          });
        },
        onRestart: handleRestart,
        onToggleFullscreen: toggleFullscreen,
        onToggleMute: toggleMute,
        onToggleGuide: () => setGuideOpen((g) => !g),
        onSelectInstrument: setActiveInstrument,
      }),
      [handleRestart, toggleFullscreen, toggleMute]
    )
  );

  const toggleSofaAdapter = () => {
    if (sofaConnected) {
      sofaAdapterRef.current.disconnect();
      setSofaConnected(false);
      setSofaInfo('Browser XPBD (60 FPS Local)');
    } else {
      sofaAdapterRef.current.connect();
      setTimeout(() => {
        const st = sofaAdapterRef.current.getStatus();
        setSofaConnected(st.connected);
        setSofaInfo(st.serverInfo);
      }, 450);
    }
  };

  // Main 60 FPS Simulation Stepper
  const onSimulationTick = useCallback(
    (dt: number, nowMs: number) => {
      const f = fpsAggRef.current;
      f.frames += 1;
      if (nowMs - f.start >= 500) {
        f.value = Math.round((f.frames * 1000) / (nowMs - f.start));
        f.frames = 0;
        f.start = nowMs;
      }

      // 1. Obtain real MediaPipe detections OR explicit pointer fallback synthetic skeleton
      const detections =
        inputMode === 'webcam'
          ? latestRef.current.detections
          : [
              buildSyntheticHandDetection({
                side: 'left',
                palmX: pointerRef.current.leftX,
                palmY: pointerRef.current.leftY,
                scale: pointerRef.current.leftDepth,
                pinchRatio: pointerRef.current.leftPinch ? 0.14 : 0.72,
                posture: pointerRef.current.leftPinch ? 'pinch' : 'open',
              }),
              buildSyntheticHandDetection({
                side: 'right',
                palmX: pointerRef.current.rightX,
                palmY: pointerRef.current.rightY,
                scale: pointerRef.current.rightDepth,
                pinchRatio: pointerRef.current.rightPinch ? 0.14 : 0.72,
                wristRollRad: pointerRef.current.rightRoll,
                posture: pointerRef.current.rightPinch ? 'pinch' : 'open',
              }),
            ];

      // 2. Gather module-specific hover candidates using intuitive tabletop coordinates
      const toTabletop = (h: HandInteractionSnapshot, minY = 0.024): HandInteractionSnapshot => ({
        ...h,
        worldPosition: {
          x: Math.max(-0.36, Math.min(0.36, h.worldPosition.x * 0.85)),
          y: Math.max(
            minY,
            Math.min(0.18, (h.heldObjectId ? 0.085 : 0.036) + h.relativeDepth * 0.075)
          ),
          z: Math.max(-0.22, Math.min(0.22, -h.worldPosition.y * 0.72)),
        },
      });

      const prevLeftTable = toTabletop(handsRef.current.left, moduleId === 'trauma-foreign-body' ? -0.03 : 0.024).worldPosition;
      const prevRightTable = toTabletop(handsRef.current.right, moduleId === 'trauma-foreign-body' ? -0.03 : 0.024).worldPosition;

      const leftCandidates =
        moduleId === 'basic-pick-place'
          ? pickPlaceRef.current.getHoverCandidates(prevLeftTable, 'left')
          : moduleId === 'trauma-foreign-body'
            ? foreignBodyRef.current.getHoverCandidates(prevLeftTable, 'left')
            : [];
      const rightCandidates =
        moduleId === 'basic-pick-place'
          ? pickPlaceRef.current.getHoverCandidates(prevRightTable, 'right')
          : moduleId === 'trauma-foreign-body'
            ? foreignBodyRef.current.getHoverCandidates(prevRightTable, 'right')
            : [];

      // 3. Process through DualHandVisionPipeline (filters + 8-state grab machine)
      const frame = pipelineRef.current.processFrame(
        detections,
        { left: leftCandidates, right: rightCandidates },
        nowMs,
        latestRef.current.inferenceMs,
        inputMode === 'webcam' ? 'webcam' : 'synthetic'
      );

      // Acoustic haptic cue on fresh grab lock
      if (frame.left.state === 'GRABBING' || frame.right.state === 'GRABBING') {
        surgicalAudio.playGrabClick();
      }

      // Record tracking loss events safely
      if (frame.right.state === 'TRACKING_LOST' && frame.right.previousState !== 'TRACKING_LOST') {
        recorderRef.current.recordEvent(
          nowMs,
          'tracking_lost',
          'warning',
          'Right hand tracking lost — instrument frozen safely',
          { hand: 'right' }
        );
      }

      // 4. Advance active training module engine
      let completed = 0;
      let total = 1;
      let complete = false;
      let message = '';

      if (moduleId === 'basic-pick-place') {
        const lTab = toTabletop(frame.left, 0.024);
        const rTab = toTabletop(frame.right, 0.024);
        frame.left = lTab;
        frame.right = rTab;
        const nextPick = pickPlaceRef.current.step(lTab, rTab, nowMs, recorderRef.current);
        setPickState(nextPick);
        completed = nextPick.completedCount;
        total = nextPick.totalCount;
        complete = nextPick.complete;
        message = nextPick.lastMessage;
      } else if (moduleId === 'lap-peg-transfer') {
        // Map normalized hand positions through exact fixed-trocar IK + rate limiting
        const mapToPegTarget = (snap: HandInteractionSnapshot, side: 'left' | 'right') => ({
          x: Math.max(-0.2, Math.min(0.2, snap.worldPosition.x * 0.55 + (side === 'left' ? -0.04 : 0.04))),
          y: Math.max(0.02, Math.min(0.16, 0.065 + snap.worldPosition.y * 0.25)),
          z: Math.max(-0.12, Math.min(0.12, -snap.relativeDepth * 0.12)),
        });

        if (!frame.left.isFrozen) {
          const tgtL = solveFulcrumIK(
            'left',
            mapToPegTarget(frame.left, 'left'),
            frame.left.wristRollRad,
            frame.left.jawOpen
          );
          leftJointsRef.current = stepFulcrumJoints(leftJointsRef.current, tgtL, dt);
        }
        if (!frame.right.isFrozen) {
          const tgtR = solveFulcrumIK(
            'right',
            mapToPegTarget(frame.right, 'right'),
            frame.right.wristRollRad,
            frame.right.jawOpen
          );
          rightJointsRef.current = stepFulcrumJoints(rightJointsRef.current, tgtR, dt);
        }

        const lPose = computeFulcrumPose('left', leftJointsRef.current);
        const rPose = computeFulcrumPose('right', rightJointsRef.current);
        setFulcrumPoses({ left: lPose, right: rPose });

        const nextPeg = pegTransferRef.current.step(
          lPose,
          rPose,
          frame.left.isFrozen,
          frame.right.isFrozen,
          nowMs,
          recorderRef.current
        );
        setPegState(nextPeg);
        completed = nextPeg.completedTransfers;
        total = nextPeg.totalRings;
        complete = nextPeg.complete;
        message = nextPeg.statusMessage;
      } else if (moduleId === 'gen-incision-precision') {
        const dominant = frame.right.confidence >= frame.left.confidence ? frame.right : frame.left;
        const mappedDominant: HandInteractionSnapshot = {
          ...dominant,
          worldPosition: {
            x: Math.max(-0.31, Math.min(0.31, dominant.worldPosition.x * 0.72)),
            y: Math.max(0.015, Math.min(0.14, 0.04 + dominant.relativeDepth * 0.06)),
            z: Math.max(-0.18, Math.min(0.18, -dominant.worldPosition.y * 0.65)),
          },
        };
        const nextInc = incisionRef.current.step(mappedDominant, nowMs, recorderRef.current);
        setIncisionState(nextInc);
        frame.right = mappedDominant;
        completed = nextInc.completedCheckpoints;
        total = nextInc.totalCheckpoints;
        complete = nextInc.complete;
        message = nextInc.statusMessage;
      } else if (moduleId === 'cardio-anatomy-lab') {
        const st = anatomyRef.current.getState();
        setAnatomyState(st);
        completed = st.identifiedIds.length;
        total = st.structures.length;
        complete = st.complete;
        message = st.statusMessage;
      } else if (moduleId === 'neuro-deformable-tissue') {
        const remap = (h: HandInteractionSnapshot): HandInteractionSnapshot => ({
          ...h,
          worldPosition: {
            x: Math.max(-0.32, Math.min(0.32, h.worldPosition.x * 0.72)),
            y: Math.max(-0.04, Math.min(0.18, 0.03 + h.relativeDepth * 0.1)),
            z: Math.max(-0.22, Math.min(0.22, -h.worldPosition.y * 0.68)),
          },
        });
        const lRemap = remap(frame.left);
        const rRemap = remap(frame.right);
        frame.left = lRemap;
        frame.right = rRemap;
        const nextDef = deformableRef.current.step(lRemap, rRemap, dt, nowMs, recorderRef.current);
        setDeformState(nextDef);
        completed = nextDef.completedTargets;
        total = nextDef.totalTargets;
        complete = nextDef.complete;
        message = nextDef.statusMessage;
      } else if (moduleId === 'trauma-foreign-body') {
        const lTab = toTabletop(frame.left, -0.03);
        const rTab = toTabletop(frame.right, -0.03);
        frame.left = lTab;
        frame.right = rTab;
        const nextFor = foreignBodyRef.current.step(lTab, rTab, nowMs, recorderRef.current);
        setForeignState(nextFor);
        completed = nextFor.extractedCount;
        total = nextFor.totalCount;
        complete = nextFor.complete;
        message = nextFor.statusMessage;
      } else if (moduleId === 'basic-needle-manipulation') {
        const dominant = frame.right.confidence >= frame.left.confidence ? frame.right : frame.left;
        const mapped: HandInteractionSnapshot = {
          ...dominant,
          worldPosition: {
            x: Math.max(-0.28, Math.min(0.28, dominant.worldPosition.x * 0.7)),
            y: Math.max(0.015, Math.min(0.14, 0.04 + dominant.relativeDepth * 0.06)),
            z: Math.max(-0.16, Math.min(0.16, -dominant.worldPosition.y * 0.6)),
          },
        };
        const nextNeedle = needleRef.current.step(mapped, nowMs, recorderRef.current);
        setNeedleState(nextNeedle);
        frame.right = mapped;
        completed = nextNeedle.completedBites;
        total = nextNeedle.totalBites;
        complete = nextNeedle.complete;
        message = nextNeedle.statusMessage;
      } else if (moduleId === 'cardio-cabg-anastomosis') {
        const dominant = frame.right.confidence >= frame.left.confidence ? frame.right : frame.left;
        const mapped: HandInteractionSnapshot = {
          ...dominant,
          worldPosition: {
            x: Math.max(-0.22, Math.min(0.22, dominant.worldPosition.x * 0.65)),
            y: Math.max(0.024, Math.min(0.14, 0.04 + dominant.relativeDepth * 0.055)),
            z: Math.max(-0.18, Math.min(0.18, -dominant.worldPosition.y * 0.65)),
          },
        };
        const nextCabg = cabgRef.current.step(mapped, nowMs, recorderRef.current);
        setCabgState(nextCabg);
        frame.right = mapped;
        completed = nextCabg.completedSteps;
        total = nextCabg.totalSteps;
        complete = nextCabg.complete;
        message = nextCabg.statusMessage;
      } else if (moduleId === 'cardio-vessel-id') {
        const st = coronaryRef.current.getState();
        setCoronaryState(st);
        completed = st.identifiedIds.length;
        total = st.landmarks.length;
        complete = st.complete;
        message = st.statusMessage;
      }

      // 5. Record deterministic kinematics & 10 Hz replay sample
      recorderRef.current.sampleFrame({
        nowMs,
        dtSeconds: dt,
        leftPos: frame.left.worldPosition,
        rightPos: frame.right.worldPosition,
        leftJaw: frame.left.jawOpen,
        rightJaw: frame.right.jawOpen,
        leftState: frame.left.state,
        rightState: frame.right.state,
        leftTracked: !frame.left.isFrozen && frame.left.confidence > 0.5,
        rightTracked: !frame.right.isFrozen && frame.right.confidence > 0.5,
      });

      const nextHands = { left: frame.left, right: frame.right };
      handsRef.current = nextHands;
      setHands(nextHands);

      // Throttle React HUD DOM updates to ~12 Hz for ultra-smooth 60 FPS WebGL
      if (nowMs - hudSyncRef.current >= 80) {
        hudSyncRef.current = nowMs;
        const live = recorderRef.current.getLiveMetrics();
        const errCount = live.instrumentCollisions + live.unintendedContacts + live.droppedObjects;

        // Trigger procedural Web Audio cues on state milestones
        const prevA = prevAudioSnapRef.current;
        if (complete && !prevA.complete) {
          surgicalAudio.playSessionComplete();
        } else if (completed > prevA.completed) {
          surgicalAudio.playObjectiveChime();
        } else if (errCount > prevA.errors) {
          surgicalAudio.playAlertTone();
        }
        prevAudioSnapRef.current = { completed, errors: errCount, complete };

        setHudStats({
          elapsedSec: Math.floor(live.completionTimeMs / 1000),
          errors: errCount,
          renderFps: f.value,
          completed,
          total,
          complete,
          message,
        });
        setOverlayLandmarks({
          left: frame.left.landmarks,
          right: frame.right.landmarks,
        });
      }
    },
    [inputMode, latestRef, moduleId]
  );

  // Pointer fallback event handlers (only active when user enables Pointer Fallback)
  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (inputMode !== 'pointer_fallback') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0.08, Math.min(0.92, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.08, Math.min(0.92, (e.clientY - rect.top) / rect.height));
    if (pointerRef.current.shiftLeftMode) {
      pointerRef.current.leftX = nx;
      pointerRef.current.leftY = ny;
    } else {
      pointerRef.current.rightX = nx;
      pointerRef.current.rightY = ny;
    }
  };

  const handleViewportPointerDown = () => {
    if (inputMode !== 'pointer_fallback') return;
    if (pointerRef.current.shiftLeftMode) pointerRef.current.leftPinch = true;
    else pointerRef.current.rightPinch = true;
  };

  const handleViewportPointerUp = () => {
    if (inputMode !== 'pointer_fallback') return;
    pointerRef.current.rightPinch = false;
    pointerRef.current.leftPinch = false;
  };

  const handleViewportWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (inputMode !== 'pointer_fallback') return;
    const delta = -Math.sign(e.deltaY) * 0.008;
    if (pointerRef.current.shiftLeftMode) {
      pointerRef.current.leftDepth = Math.max(0.09, Math.min(0.24, pointerRef.current.leftDepth + delta));
    } else {
      pointerRef.current.rightDepth = Math.max(0.09, Math.min(0.24, pointerRef.current.rightDepth + delta));
    }
  };

  const cameraPreset = useMemo<[number, number, number]>(() => {
    if (moduleId === 'lap-peg-transfer') return [0, 0.34, 0.38];
    if (moduleId === 'gen-incision-precision' || moduleId === 'cardio-cabg-anastomosis') return [0, 0.4, 0.34];
    if (moduleId === 'cardio-anatomy-lab' || moduleId === 'cardio-vessel-id') return [0, 0.14, 0.78];
    if (moduleId === 'neuro-deformable-tissue') return [0, 0.42, 0.48];
    return [0, 0.44, 0.44];
  }, [moduleId]);

  if (!mod || mod.status !== 'available') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#050811] pt-20 text-center">
        <h1 className="font-display text-2xl font-bold text-white">Module Unavailable</h1>
        <p className="mt-2 text-sm text-slate-400">
          Select one of the 5 playable surgical modules from the Simulation Library.
        </p>
        <Link to="/library" className="mt-4 rounded-full bg-cyan-500 px-5 py-2 text-xs font-semibold text-slate-950">
          Return to Simulation Library
        </Link>
      </div>
    );
  }

  const formatClock = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  const anyTrackingLost =
    inputMode === 'webcam' &&
    telemetry.cameraStatus === 'ready' &&
    hands.left.isFrozen &&
    hands.right.isFrozen;

  const selectedAnatomyStruct =
    anatomyState.structures.find((s) => s.id === anatomyState.selectedId) ?? null;

  return (
    <div
      ref={containerRef}
      className="relative flex h-screen w-screen flex-col overflow-hidden bg-[#040710] pt-16 text-slate-100 select-none"
    >
      {/* ==================== TOP CLINICAL HUD BAR ==================== */}
      <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-[#060b17]/90 px-4 py-2 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-sm font-bold text-white">{mod.title}</span>
              <span className="rounded-full border border-cyan-500/35 bg-cyan-500/10 px-2 py-0.5 font-mono-tech text-[10px] uppercase text-cyan-300">
                {mode}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">{hudStats.message}</p>
          </div>
        </div>

        {/* Live Telemetry Counters */}
        <div className="flex flex-wrap items-center gap-2 font-mono-tech text-xs">
          <div className="rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 py-1 text-cyan-300">
            TIME {formatClock(hudStats.elapsedSec)}
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 py-1 text-emerald-300">
            OBJ {hudStats.completed}/{hudStats.total}
          </div>
          <div
            className={`rounded-lg border px-2.5 py-1 ${
              hudStats.errors > 0
                ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                : 'border-slate-800 bg-slate-950/80 text-slate-300'
            }`}
          >
            ERR {hudStats.errors}
          </div>
          <div className="hidden rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 py-1 text-slate-300 sm:block">
            {hudStats.renderFps} FPS
          </div>
        </div>

        {/* Workspace Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setInputMode((m) => (m === 'webcam' ? 'pointer_fallback' : 'webcam'))}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition ${
              inputMode === 'webcam'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
            }`}
            title="Switch between real Webcam Hand Tracking and Pointer Verification Fallback"
          >
            {inputMode === 'webcam' ? <Camera className="h-3.5 w-3.5" /> : <MousePointer2 className="h-3.5 w-3.5" />}
            {inputMode === 'webcam' ? 'Webcam Vision' : 'Pointer Fallback'}
          </button>

          <button
            type="button"
            onClick={() => setDisplayMode((d) => (d === 'full3d' ? 'overlay' : 'full3d'))}
            className="hidden items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] text-slate-200 hover:border-cyan-400/50 md:inline-flex"
            title="Toggle Experimental Webcam Overlay Mode"
          >
            <Layers className="h-3.5 w-3.5 text-cyan-400" />
            {displayMode === 'full3d' ? '3D Mode' : 'Overlay Mode'}
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !paused;
              setPaused(next);
              recorderRef.current.setPaused(next);
            }}
            className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-200 hover:border-cyan-400/50"
            title={paused ? 'Resume' : 'Pause'}
          >
            {paused ? <Play className="h-4 w-4 text-emerald-400" /> : <Pause className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={handleRestart}
            className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-200 hover:border-cyan-400/50"
            title="Restart Module"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleQuickRecenter}
            className="hidden items-center gap-1 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/20 lg:inline-flex"
            title="Re-center your current hand position as home zero instantly"
          >
            <Crosshair className="h-3.5 w-3.5" /> Re-Center
          </button>

          <Link
            to={`/calibration/${mod.id}?mode=${mode}`}
            className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-200 hover:border-cyan-400/50"
            title="Recalibrate Camera"
          >
            <Sliders className="h-4 w-4" />
          </Link>

          <button
            type="button"
            onClick={toggleMute}
            className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-200 hover:border-cyan-400/50"
            title={audioMuted ? 'Unmute Surgical Audio (M)' : 'Mute Surgical Audio (M)'}
          >
            {audioMuted ? <VolumeX className="h-4 w-4 text-slate-500" /> : <Volume2 className="h-4 w-4 text-cyan-400" />}
          </button>

          <button
            type="button"
            onClick={() => setGuideOpen((g) => !g)}
            className={`rounded-lg border p-1.5 transition ${
              guideOpen
                ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-cyan-400/50'
            }`}
            title="Toggle Gesture & Shortcut Guide (G)"
          >
            <HelpCircle className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-200 hover:border-cyan-400/50"
            title="Toggle Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => void handleFinishSession()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-400 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:brightness-110"
          >
            <Flag className="h-3.5 w-3.5" /> Finish
          </button>
        </div>
      </div>

      {/* ==================== CENTRAL 3D OPERATING VIEWPORT ==================== */}
      <div
        className="relative flex-1 overflow-hidden"
        onPointerMove={handleViewportPointerMove}
        onPointerDown={handleViewportPointerDown}
        onPointerUp={handleViewportPointerUp}
        onWheel={handleViewportWheel}
      >
        {/* Background Live Webcam Feed — kept 1px active in full3d so browser never throttles decoding */}
        <video
          ref={videoRef}
          playsInline
          muted
          className={
            displayMode === 'overlay' && inputMode === 'webcam'
              ? 'pointer-events-none absolute inset-0 h-full w-full -scale-x-100 object-cover opacity-55'
              : 'pointer-events-none absolute h-px w-px opacity-0'
          }
        />

        {/* Primary Three.js WebGL2 Canvas */}
        <Canvas
          shadows
          camera={{ position: cameraPreset, fov: 42 }}
          dpr={[1, 2]}
          gl={{ antialias: true, alpha: displayMode === 'overlay', powerPreference: 'high-performance' }}
        >
          {displayMode === 'full3d' && <color attach="background" args={['#060b16']} />}
          <ambientLight intensity={0.62} />
          <directionalLight position={[1.5, 2.8, 2.2]} intensity={2.2} castShadow />
          <directionalLight position={[-1.8, 1.4, -1.2]} intensity={0.8} color="#38bdf8" />
          <pointLight position={[0, 0.8, 0.4]} intensity={0.9} color="#e0f2fe" />
          <Environment preset="studio" environmentIntensity={0.38} />

          <SimFrameDriver paused={paused} onTick={onSimulationTick} />

          {moduleId === 'basic-pick-place' && (
            <PickPlaceScene3D
              state={pickState}
              leftHand={hands.left}
              rightHand={hands.right}
              mode={mode}
            />
          )}

          {moduleId === 'lap-peg-transfer' && (
            <PegTransferScene3D
              state={pegState}
              leftPose={fulcrumPoses.left}
              rightPose={fulcrumPoses.right}
              leftFrozen={hands.left.isFrozen}
              rightFrozen={hands.right.isFrozen}
              mode={mode}
            />
          )}

          {moduleId === 'gen-incision-precision' && (
            <IncisionScene3D state={incisionState} dominantHand={hands.right} mode={mode} />
          )}

          {moduleId === 'cardio-anatomy-lab' && (
            <AnatomyLabScene3D
              state={anatomyState}
              leftHand={hands.left}
              rightHand={hands.right}
              mode={mode}
              onSelectStructure={(id) => {
                const next = anatomyRef.current.selectStructure(id, performance.now(), recorderRef.current);
                setAnatomyState(next);
              }}
              onHoverStructure={(id) => {
                anatomyRef.current.setHovered(id);
                setAnatomyState(anatomyRef.current.getState());
              }}
            />
          )}

          {moduleId === 'cardio-cabg-anastomosis' && (
          <div className="absolute top-14 left-4 z-20 space-y-3">
            <CardiacMonitorHUD
              bpm={cabgState.bpm}
              perfusionPct={cabgState.perfusionPct}
              stabilized={cabgState.stabilized}
              arrhythmiaFlash={cabgState.arrhythmiaFlash}
              stageLabel={`CABG Stage ${Math.min(4, cabgState.stageIndex + 1)}/4: ${cabgState.stage.toUpperCase()}`}
            />
            <div className="astra-glass w-72 rounded-2xl p-3.5 text-xs">
              <p className="font-mono-tech text-[10px] uppercase tracking-widest text-rose-300">
                Off-Pump LIMA-to-LAD Checklist
              </p>
              <div className="mt-2 space-y-1.5">
                {[
                  { label: '1. Epicardial Stabilizer Lock', done: cabgState.stabilized },
                  { label: '2. Proximal & Distal Micro-Clamps', done: cabgState.clamps.every((c) => c.completed) },
                  { label: '3. Longitudinal LAD Arteriotomy', done: cabgState.arteriotomyPoints.every((a) => a.completed) },
                  { label: '4. 4-Stitch LIMA Anastomosis', done: cabgState.suturePoints.every((s) => s.completed) },
                ].map((step) => (
                  <div
                    key={step.label}
                    className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 font-mono-tech text-[11px] ${
                      step.done
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-slate-950/70 text-slate-400'
                    }`}
                  >
                    <span>{step.label}</span>
                    <span>{step.done ? '✓' : '…'}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {moduleId === 'cardio-vessel-id' && (
          <div className="absolute top-14 left-4 z-20 space-y-3">
            <CardiacMonitorHUD
              bpm={coronaryState.bpm}
              perfusionPct={88}
              stageLabel={`Mapped ${coronaryState.identifiedIds.length}/${coronaryState.landmarks.length} Cardiac Landmarks`}
            />
            <div className="astra-glass w-72 rounded-2xl p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-[10px] uppercase text-cyan-300">
                  Cardiac View Controls
                </span>
                <button
                  type="button"
                  onClick={() => {
                    coronaryRef.current.setXrayMode(!coronaryState.xrayMode);
                    setCoronaryState(coronaryRef.current.getState());
                  }}
                  className={`rounded-full border px-2.5 py-0.5 font-mono-tech text-[10px] ${
                    coronaryState.xrayMode
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                      : 'border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  {coronaryState.xrayMode ? 'X-Ray Valves: ON' : 'X-Ray Valves: OFF'}
                </button>
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                {[
                  { bpm: 72, label: '72 BPM' },
                  { bpm: 95, label: '95 BPM' },
                  { bpm: 0, label: 'Arrest 0' },
                ].map((preset) => (
                  <button
                    key={preset.bpm}
                    type="button"
                    onClick={() => {
                      coronaryRef.current.setBpm(preset.bpm);
                      setCoronaryState(coronaryRef.current.getState());
                    }}
                    className={`rounded-lg border py-1 font-mono-tech text-[10px] ${
                      coronaryState.bpm === preset.bpm
                        ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                        : 'border-slate-800 bg-slate-950/60 text-slate-400'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              {(() => {
                const cur = coronaryState.landmarks.find(
                  (l) => l.id === (coronaryState.activeTargetId ?? coronaryState.selectedId)
                );
                if (!cur) return null;
                return (
                  <div className="mt-3 border-t border-slate-800 pt-2.5">
                    <span className="font-mono-tech text-[10px] uppercase text-amber-300">
                      Active Target Vessel
                    </span>
                    <h3 className="font-display text-sm font-bold text-white">{cur.name}</h3>
                    <p className="mt-1 text-[11px] text-slate-300">{cur.territory}</p>
                    <p className="mt-1 text-[11px] text-cyan-300/90">{cur.clinicalSignificance}</p>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {moduleId === 'neuro-deformable-tissue' && (
            <DeformableTissueScene3D
              state={deformState}
              leftHand={hands.left}
              rightHand={hands.right}
              mode={mode}
            />
          )}

          {moduleId === 'trauma-foreign-body' && (
            <ForeignBodyScene3D
              state={foreignState}
              leftHand={hands.left}
              rightHand={hands.right}
              mode={mode}
            />
          )}

          {moduleId === 'basic-needle-manipulation' && (
            <NeedleManipulationScene3D
              state={needleState}
              dominantHand={hands.right}
              mode={mode}
            />
          )}

          {moduleId === 'cardio-cabg-anastomosis' && (
            <CabgBypassScene3D
              state={cabgState}
              dominantHand={hands.right}
              mode={mode}
            />
          )}

          {moduleId === 'cardio-vessel-id' && (
            <CoronaryMappingScene3D
              state={coronaryState}
              leftHand={hands.left}
              rightHand={hands.right}
              mode={mode}
              onSelectLandmark={(id) => {
                const next = coronaryRef.current.selectLandmark(id, performance.now(), recorderRef.current);
                setCoronaryState(next);
              }}
              onHoverLandmark={(id) => {
                coronaryRef.current.setHovered(id);
                setCoronaryState(coronaryRef.current.getState());
              }}
            />
          )}
        </Canvas>

        <GestureGuideModal
          open={guideOpen}
          onClose={() => setGuideOpen(false)}
          activeInstrument={activeInstrument}
          leftHand={hands.left}
          rightHand={hands.right}
        />

        {/* ==================== TRACKING LOST / CAMERA ERROR SAFETY BANNER ==================== */}
        {anyTrackingLost && (
          <div className="pointer-events-none absolute top-4 left-1/2 z-20 -translate-x-1/2 rounded-full border border-rose-500/60 bg-rose-950/90 px-4 py-1.5 font-mono-tech text-xs font-semibold text-rose-200 shadow-lg backdrop-blur">
            <AlertTriangle className="mr-1.5 inline h-4 w-4 text-rose-400" />
            TRACKING LOST — INSTRUMENTS SAFELY FROZEN · RAISE HANDS INTO FRAME
          </div>
        )}

        {inputMode === 'webcam' &&
          telemetry.cameraStatus !== 'ready' &&
          telemetry.cameraStatus !== 'requesting' &&
          telemetry.cameraStatus !== 'loading_model' && (
            <div className="astra-glass absolute top-4 left-1/2 z-30 flex -translate-x-1/2 flex-wrap items-center gap-3 rounded-2xl border border-amber-500/40 px-4 py-2.5 text-xs">
              <AlertTriangle className="h-4 w-4 text-amber-400" />
              <span className="text-slate-200">{telemetry.errorMessage || 'Webcam offline.'}</span>
              <button
                type="button"
                onClick={() => void retryCamera()}
                className="inline-flex items-center gap-1 rounded-full bg-cyan-500 px-3 py-1 font-semibold text-slate-950"
              >
                <RefreshCw className="h-3 w-3" /> Retry
              </button>
              <button
                type="button"
                onClick={() => setInputMode('pointer_fallback')}
                className="rounded-full border border-amber-400/50 bg-amber-500/15 px-3 py-1 font-semibold text-amber-200"
              >
                Switch to Pointer Fallback
              </button>
            </div>
          )}

        {inputMode === 'pointer_fallback' && (
          <div className="pointer-events-none absolute top-3 left-4 z-20 rounded-xl border border-amber-500/35 bg-slate-950/85 px-3 py-1.5 font-mono-tech text-[11px] text-amber-200 backdrop-blur">
            POINTER FALLBACK · Move Mouse = Right Hand · Click/Space = Pinch · Shift = Left Hand · Scroll = Depth
          </div>
        )}

        {/* ==================== FLOATING SURGICAL INSTRUMENT TRAY (BOTTOM CENTER) ==================== */}
        <div className="astra-glass absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-2xl px-3 py-2">
          <Wrench className="mr-1 h-4 w-4 text-cyan-400" />
          {INSTRUMENT_TRAY.map((inst) => (
            <button
              key={inst.type}
              type="button"
              onClick={() => setActiveInstrument(inst.type)}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                activeInstrument === inst.type
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
                  : 'text-slate-400 hover:bg-slate-800/70 hover:text-white'
              }`}
            >
              {inst.label}
            </button>
          ))}
        </div>

        {/* ==================== MODULE-SPECIFIC SIDE TELEMETRY PANELS ==================== */}
        {moduleId === 'gen-incision-precision' && (
          <div className="astra-glass absolute top-14 left-4 z-20 w-60 rounded-2xl p-3.5 text-xs">
            <p className="font-mono-tech text-[10px] uppercase tracking-widest text-cyan-400">
              Scalpel Telemetry
            </p>
            <div className="mt-2 space-y-1.5 font-mono-tech">
              <div className="flex justify-between">
                <span className="text-slate-400">Blade State</span>
                <span className={incisionState.bladeEngaged ? 'text-emerald-400 font-bold' : 'text-slate-300'}>
                  {incisionState.bladeEngaged ? 'CUTTING ARMED' : 'SAFE / DISARMED'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Mean Dev</span>
                <span className="text-white">{incisionState.meanDeviationMm} mm</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Max Dev</span>
                <span className="text-amber-300">{incisionState.maxDeviationMm} mm</span>
              </div>
            </div>
          </div>
        )}

        {moduleId === 'cardio-anatomy-lab' && (
          <div className="astra-glass absolute top-14 left-4 z-20 w-72 rounded-2xl p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-mono-tech text-[10px] uppercase tracking-widest text-cyan-400">
                Organ Atlas Selector
              </span>
              <button
                type="button"
                onClick={() => {
                  anatomyRef.current.setOrgan(anatomyState.organ, !anatomyState.quizActive);
                  setAnatomyState(anatomyRef.current.getState());
                }}
                className="rounded-full border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-0.5 font-mono-tech text-[10px] text-cyan-300"
              >
                {anatomyState.quizActive ? 'Quiz Mode' : 'Explore Mode'}
              </button>
            </div>
            <div className="mt-2.5 grid grid-cols-4 gap-1.5">
              {(['heart', 'brain', 'liver', 'kidney'] as OrganAssemblyId[]).map((org) => (
                <button
                  key={org}
                  type="button"
                  onClick={() => {
                    anatomyRef.current.setOrgan(org, anatomyState.quizActive);
                    setAnatomyState(anatomyRef.current.getState());
                  }}
                  className={`rounded-lg py-1.5 text-[11px] font-semibold capitalize transition ${
                    anatomyState.organ === org
                      ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
                      : 'border border-slate-800 bg-slate-950/60 text-slate-400 hover:text-white'
                  }`}
                >
                  {org}
                </button>
              ))}
            </div>

            {selectedAnatomyStruct && (
              <div className="mt-3.5 border-t border-slate-800 pt-3">
                <span className="font-mono-tech text-[10px] uppercase text-teal-400">
                  {selectedAnatomyStruct.category}
                </span>
                <h3 className="font-display text-sm font-bold text-white">
                  {selectedAnatomyStruct.name}
                </h3>
                <p className="mt-1 leading-relaxed text-slate-300">
                  {selectedAnatomyStruct.clinicalSummary}
                </p>
                <p className="mt-1.5 text-[11px] text-cyan-300/90">
                  <strong>Surgical Note:</strong> {selectedAnatomyStruct.surgicalNote}
                </p>
              </div>
            )}
          </div>
        )}

        {moduleId === 'cardio-cabg-anastomosis' && (
          <div className="absolute top-14 left-4 z-20 space-y-3">
            <CardiacMonitorHUD
              bpm={cabgState.bpm}
              perfusionPct={cabgState.perfusionPct}
              stabilized={cabgState.stabilized}
              arrhythmiaFlash={cabgState.arrhythmiaFlash}
              stageLabel={`CABG Stage ${Math.min(4, cabgState.stageIndex + 1)}/4: ${cabgState.stage.toUpperCase()}`}
            />
            <div className="astra-glass w-72 rounded-2xl p-3.5 text-xs">
              <p className="font-mono-tech text-[10px] uppercase tracking-widest text-rose-300">
                Off-Pump LIMA-to-LAD Checklist
              </p>
              <div className="mt-2 space-y-1.5">
                {[
                  { label: '1. Epicardial Stabilizer Lock', done: cabgState.stabilized },
                  { label: '2. Proximal & Distal Micro-Clamps', done: cabgState.clamps.every((c) => c.completed) },
                  { label: '3. Longitudinal LAD Arteriotomy', done: cabgState.arteriotomyPoints.every((a) => a.completed) },
                  { label: '4. 4-Stitch LIMA Anastomosis', done: cabgState.suturePoints.every((s) => s.completed) },
                ].map((step) => (
                  <div
                    key={step.label}
                    className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 font-mono-tech text-[11px] ${
                      step.done
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-slate-950/70 text-slate-400'
                    }`}
                  >
                    <span>{step.label}</span>
                    <span>{step.done ? '✓' : '…'}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {moduleId === 'cardio-vessel-id' && (
          <div className="absolute top-14 left-4 z-20 space-y-3">
            <CardiacMonitorHUD
              bpm={coronaryState.bpm}
              perfusionPct={88}
              stageLabel={`Mapped ${coronaryState.identifiedIds.length}/${coronaryState.landmarks.length} Cardiac Landmarks`}
            />
            <div className="astra-glass w-72 rounded-2xl p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-[10px] uppercase text-cyan-300">
                  Cardiac View Controls
                </span>
                <button
                  type="button"
                  onClick={() => {
                    coronaryRef.current.setXrayMode(!coronaryState.xrayMode);
                    setCoronaryState(coronaryRef.current.getState());
                  }}
                  className={`rounded-full border px-2.5 py-0.5 font-mono-tech text-[10px] ${
                    coronaryState.xrayMode
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                      : 'border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  {coronaryState.xrayMode ? 'X-Ray Valves: ON' : 'X-Ray Valves: OFF'}
                </button>
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                {[
                  { bpm: 72, label: '72 BPM' },
                  { bpm: 95, label: '95 BPM' },
                  { bpm: 0, label: 'Arrest 0' },
                ].map((preset) => (
                  <button
                    key={preset.bpm}
                    type="button"
                    onClick={() => {
                      coronaryRef.current.setBpm(preset.bpm);
                      setCoronaryState(coronaryRef.current.getState());
                    }}
                    className={`rounded-lg border py-1 font-mono-tech text-[10px] ${
                      coronaryState.bpm === preset.bpm
                        ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                        : 'border-slate-800 bg-slate-950/60 text-slate-400'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              {(() => {
                const cur = coronaryState.landmarks.find(
                  (l) => l.id === (coronaryState.activeTargetId ?? coronaryState.selectedId)
                );
                if (!cur) return null;
                return (
                  <div className="mt-3 border-t border-slate-800 pt-2.5">
                    <span className="font-mono-tech text-[10px] uppercase text-amber-300">
                      Active Target Vessel
                    </span>
                    <h3 className="font-display text-sm font-bold text-white">{cur.name}</h3>
                    <p className="mt-1 text-[11px] text-slate-300">{cur.territory}</p>
                    <p className="mt-1 text-[11px] text-cyan-300/90">{cur.clinicalSignificance}</p>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {moduleId === 'neuro-deformable-tissue' && (
          <div className="astra-glass absolute top-14 left-4 z-20 w-72 rounded-2xl p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-mono-tech text-[10px] uppercase tracking-widest text-purple-300">
                Soft-Tissue Biomechanics
              </span>
              <span className="font-mono-tech text-[10px] text-cyan-300">
                {deformState.mesh.backend === 'sofa-fem-ws' ? 'SOFA FEM' : 'XPBD'}
              </span>
            </div>
            <div className="mt-2.5">
              <div className="flex justify-between font-mono-tech text-[11px]">
                <span className="text-slate-400">Peak Tissue Strain</span>
                <span
                  className={
                    deformState.strainLevel === 'critical'
                      ? 'text-rose-400 font-bold'
                      : deformState.strainLevel === 'caution'
                        ? 'text-amber-300'
                        : 'text-emerald-300'
                  }
                >
                  {deformState.peakStrainPct}% ({deformState.strainLevel.toUpperCase()})
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full transition-all ${
                    deformState.strainLevel === 'critical'
                      ? 'bg-rose-500'
                      : deformState.strainLevel === 'caution'
                        ? 'bg-amber-400'
                        : 'bg-emerald-400'
                  }`}
                  style={{ width: `${Math.min(100, deformState.peakStrainPct)}%` }}
                />
              </div>
            </div>
            <div className="mt-3 border-t border-slate-800 pt-2.5">
              <p className="text-[11px] text-slate-400">{sofaInfo}</p>
              <button
                type="button"
                onClick={toggleSofaAdapter}
                className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 py-1.5 font-mono-tech text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
              >
                <Cpu className="h-3.5 w-3.5" />
                {sofaConnected ? 'Disconnect SOFA Adapter' : 'Connect Local SOFA FEM (:8765)'}
              </button>
            </div>
          </div>
        )}

        {/* ==================== WEBCAM PIP + 21-LANDMARK HAND HUD (BOTTOM RIGHT) ==================== */}
        <div className="astra-glass absolute right-4 bottom-4 z-20 w-56 overflow-hidden rounded-2xl p-2">
          <div className="mb-1 flex items-center justify-between px-1 font-mono-tech text-[10px]">
            <span className="inline-flex items-center gap-1 text-cyan-300">
              <Hand className="h-3 w-3" /> Hand Tracking
            </span>
            <span className="text-slate-400">
              L:{hands.left.state.slice(0, 4)} · R:{hands.right.state.slice(0, 4)}
            </span>
          </div>
          <div
            className="relative w-full overflow-hidden rounded-xl border border-slate-800 bg-[#03060d]"
            style={{ aspectRatio: `${telemetry.videoAspect}` }}
          >
            {displayMode === 'full3d' && inputMode === 'webcam' && (
              <video
                ref={pipVideoRef}
                playsInline
                muted
                className="h-full w-full -scale-x-100 object-fill opacity-75"
              />
            )}
            <div className="absolute inset-0">
              <HandOverlayCanvas
                leftLandmarks={overlayLandmarks.left}
                rightLandmarks={overlayLandmarks.right}
                leftPinching={hands.left.instrumentActionActive}
                rightPinching={hands.right.instrumentActionActive}
              />
            </div>
          </div>
        </div>

        {/* ==================== COMPLETION CELEBRATION BANNER ==================== */}
        {hudStats.complete && (
          <div className="astra-glass absolute top-1/2 left-1/2 z-30 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-emerald-400/50 p-7 text-center shadow-2xl">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
            <h2 className="font-display mt-3 text-2xl font-bold text-white">
              All Objectives Completed!
            </h2>
            <p className="mt-1.5 text-xs text-slate-300">
              Active Time: {formatClock(hudStats.elapsedSec)} · Errors Recorded: {hudStats.errors}
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <button
                type="button"
                onClick={handleRestart}
                className="rounded-full border border-slate-700 px-5 py-2.5 text-xs font-semibold text-slate-200 hover:border-cyan-400/50"
              >
                Practice Again
              </button>
              <button
                type="button"
                onClick={() => void handleFinishSession()}
                className="astra-glow-emerald inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 px-6 py-2.5 text-xs font-semibold text-slate-950"
              >
                <Eye className="h-3.5 w-3.5" /> View Results & Replay
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
