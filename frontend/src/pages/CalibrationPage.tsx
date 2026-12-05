import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Crosshair,
  Hand,
  RefreshCw,
  Sliders,
  Sun,
} from 'lucide-react';
import {
  CalibrationWizardEngine,
  DualHandVisionPipeline,
  createDefaultCalibrationProfile,
  type CalibrationWizardState,
  type FilterAlgorithm,
  type Landmark3D,
} from '@astra/vision-engine';
import { getModuleById } from '@astra/simulation-engine';
import { useHandTracking } from '../hooks/useHandTracking';
import { HandOverlayCanvas } from '../components/vision/HandOverlayCanvas';
import { SurgicalBotSpinner } from '../components/vision/SurgicalBotSpinner';
import { useAstraStore } from '../store/useAstraStore';

const STEP_LABELS = [
  { key: 'CAMERA_CHECK', label: '1. Camera & Light' },
  { key: 'NEUTRAL_POSE', label: '2. Open Hand Baseline' },
  { key: 'PINCH_POSE', label: '3. Pinch Threshold' },
  { key: 'SENSITIVITY_CHECK', label: '4. Live Verify & Tune' },
];

export function CalibrationPage() {
  const { moduleId = 'basic-pick-place' } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const mod = getModuleById(moduleId);
  const mode = searchParams.get('mode') || 'guided';

  const { calibration, setCalibration } = useAstraStore();
  const { videoRef, latestRef, telemetry, retryCamera } = useHandTracking(true);

  const wizardRef = useRef<CalibrationWizardEngine>(new CalibrationWizardEngine(1300));
  const extractorRef = useRef<DualHandVisionPipeline>(new DualHandVisionPipeline({ calibration }));

  const [sensitivity, setSensitivity] = useState(calibration.sensitivity);
  const [depthSensitivity, setDepthSensitivity] = useState(calibration.depthSensitivity);
  const [filterAlgo, setFilterAlgo] = useState<FilterAlgorithm>(calibration.filterAlgorithm);

  const [wizardState, setWizardState] = useState<CalibrationWizardState>({
    step: 'CAMERA_CHECK',
    progress: 0,
    instruction: 'Grant webcam permission and position your hands in even lighting.',
    statusMessage: 'Initializing local MediaPipe Hand Landmarker...',
    leftDetected: false,
    rightDetected: false,
    framingOk: false,
    scaleStatus: 'optimal',
    livePinchRatio: null,
    liveScale: null,
    lightingScore: 0.85,
    stableHoldMs: 0,
    requiredHoldMs: 1300,
    profile: null,
  });

  const [overlayHands, setOverlayHands] = useState<{
    left: Landmark3D[];
    right: Landmark3D[];
    leftPinch: boolean;
    rightPinch: boolean;
  }>({ left: [], right: [], leftPinch: false, rightPinch: false });

  // Interactive Step 4 live verification test reticle state
  const [testReticle, setTestReticle] = useState({
    xPct: 50,
    yPct: 50,
    pinching: false,
    targetGrabbed: false,
    verifiedCount: 0,
  });
  const targetSlotRef = useRef({ xPct: 30, yPct: 50 });
  const lastProfileRef = useRef<CalibrationWizardState['profile']>(null);

  useEffect(() => {
    extractorRef.current.setAspectRatio(telemetry.videoAspect);
  }, [telemetry.videoAspect]);

  useEffect(() => {
    wizardRef.current.setCameraStatus(telemetry.cameraStatus === 'ready', telemetry.lightingScore);
  }, [telemetry.cameraStatus, telemetry.lightingScore]);

  useEffect(() => {
    wizardRef.current.setTuning(sensitivity, depthSensitivity, filterAlgo);
  }, [sensitivity, depthSensitivity, filterAlgo]);

  useEffect(() => {
    let mounted = true;
    let raf = 0;
    let lastUi = 0;

    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!mounted) return;
      const now = performance.now();
      const dets = latestRef.current.detections;
      const raw = extractorRef.current.extractRawFeatures(dets, now);
      const next = wizardRef.current.update(raw.left, raw.right, now, false);

      if (next.profile && next.profile !== lastProfileRef.current) {
        lastProfileRef.current = next.profile;
        extractorRef.current.setCalibration(next.profile);
      }

      // Run Step 4 live calibration sandbox test using the freshly calibrated profile
      if (next.step === 'SENSITIVITY_CHECK' && next.profile) {
        const frame = extractorRef.current.processFrame(
          dets,
          { left: [], right: [] },
          now,
          latestRef.current.inferenceMs,
          'webcam'
        );
        const active = frame.right.confidence >= frame.left.confidence ? frame.right : frame.left;
        if (!active.isFrozen && active.confidence > 0.5) {
          const xPct = Math.max(8, Math.min(92, 50 + (active.worldPosition.x / 0.55) * 44));
          const yPct = Math.max(10, Math.min(90, 50 - (active.worldPosition.y / 0.4) * 42));
          const pinching = active.instrumentActionActive;

          setTestReticle((prev) => {
            const distToTarget = Math.hypot(xPct - targetSlotRef.current.xPct, yPct - targetSlotRef.current.yPct);
            const distToGoal = Math.hypot(xPct - 74, yPct - 50);
            let targetGrabbed = prev.targetGrabbed;
            let verifiedCount = prev.verifiedCount;

            if (!targetGrabbed && pinching && distToTarget < 14) {
              targetGrabbed = true;
            } else if (targetGrabbed && !pinching) {
              targetGrabbed = false;
              if (distToGoal < 16) {
                verifiedCount += 1;
                targetSlotRef.current = { xPct: 26, yPct: 32 + (verifiedCount % 3) * 18 };
              }
            }
            return { xPct, yPct, pinching, targetGrabbed, verifiedCount };
          });
        }
      }

      if (now - lastUi >= 45) {
        lastUi = now;
        setWizardState(next);
        setOverlayHands({
          left: raw.left?.landmarks ?? [],
          right: raw.right?.landmarks ?? [],
          leftPinch: Boolean(
            raw.left &&
              raw.left.normalizedPinchRatio <
                (next.profile?.hands.left.pinchActivateThreshold ?? 0.34)
          ),
          rightPinch: Boolean(
            raw.right &&
              raw.right.normalizedPinchRatio <
                (next.profile?.hands.right.pinchActivateThreshold ?? 0.34)
          ),
        });
      }
    };

    raf = requestAnimationFrame(tick);
    return () => {
      mounted = false;
      cancelAnimationFrame(raf);
    };
  }, [latestRef]);

  const activeStepIdx = useMemo(() => {
    const idx = STEP_LABELS.findIndex((s) => s.key === wizardState.step);
    return idx === -1 ? 3 : idx;
  }, [wizardState.step]);

  const handleConfirmAndLaunch = () => {
    const finalProfile = wizardRef.current.completeSensitivityStep();
    setCalibration(finalProfile);
    navigate(`/simulate/${moduleId}?mode=${mode}`);
  };

  const handleQuickDefaultLaunch = () => {
    const fallback = createDefaultCalibrationProfile(sensitivity, filterAlgo);
    setCalibration(fallback);
    navigate(`/simulate/${moduleId}?mode=${mode}`);
  };

  const activeProfile = wizardState.profile;

  return (
    <div className="min-h-screen bg-[#050811] pt-24 pb-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to={`/briefing/${moduleId}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-cyan-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to {mod?.title ?? 'Briefing'}
          </Link>
          <span className="font-mono-tech rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-[11px] text-cyan-300">
            100% LOCAL WEBCAM CALIBRATION · PIXEL-MATCHED LANDMARKS
          </span>
        </div>

        {/* Step Progress Strip */}
        <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {STEP_LABELS.map((s, idx) => {
            const done = idx < activeStepIdx || wizardState.step === 'COMPLETE';
            const current = idx === activeStepIdx && wizardState.step !== 'COMPLETE';
            return (
              <div
                key={s.key}
                className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium transition ${
                  done
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                    : current
                      ? 'border-cyan-400/60 bg-cyan-500/15 text-white'
                      : 'border-slate-800 bg-slate-950/50 text-slate-500'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span>{s.label}</span>
                  {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
                </div>
              </div>
            );
          })}
        </div>

        {/* Main Split Layout */}
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Left 7 Cols: Exact-Aspect Mirrored Webcam + 1:1 Aligned 21-Landmark Overlay */}
          <div className="astra-glass overflow-hidden rounded-3xl p-4 lg:col-span-7">
            <div className="flex w-full items-center justify-center rounded-2xl border border-slate-800 bg-[#03060d] overflow-hidden">
              <div
                className="relative w-full"
                style={{ aspectRatio: `${telemetry.videoAspect}` }}
              >
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="h-full w-full -scale-x-100 object-fill opacity-90"
                />
                <div className="absolute inset-0">
                  <HandOverlayCanvas
                    leftLandmarks={overlayHands.left}
                    rightLandmarks={overlayHands.right}
                    leftPinching={overlayHands.leftPinch}
                    rightPinching={overlayHands.rightPinch}
                    aspectRatio={telemetry.videoAspect}
                    showSafeBox
                  />
                </div>

                {/* Camera Status / Error Overlay */}
                {telemetry.cameraStatus !== 'ready' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 p-6 text-center backdrop-blur-sm">
                    {telemetry.cameraStatus === 'requesting' ||
                    telemetry.cameraStatus === 'loading_model' ? (
                      <>
                        <SurgicalBotSpinner size={136} />
                        <p className="font-display mt-2 text-base font-semibold text-white">
                          {telemetry.cameraStatus === 'requesting'
                            ? 'Requesting Webcam Permission...'
                            : 'Preparing Local MediaPipe Vision Model...'}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          Running strictly inside an isolated local browser Web Worker.
                        </p>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="h-10 w-10 text-amber-400" />
                        <p className="font-display mt-3 text-base font-semibold text-white">
                          Webcam Unavailable
                        </p>
                        <p className="mt-1 max-w-md text-xs text-slate-300">
                          {telemetry.errorMessage}
                        </p>
                        <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => void retryCamera()}
                            className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950"
                          >
                            <RefreshCw className="h-3.5 w-3.5" /> Retry Camera
                          </button>
                          <button
                            type="button"
                            onClick={handleQuickDefaultLaunch}
                            className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/50"
                          >
                            Continue with Pointer Fallback
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* Bottom Telemetry Strip */}
                <div className="absolute right-3 bottom-3 left-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-950/85 px-3 py-2 font-mono-tech text-[11px] backdrop-blur-md">
                  <div className="flex items-center gap-3">
                    <span className={wizardState.leftDetected ? 'text-cyan-300' : 'text-slate-500'}>
                      ● L {wizardState.leftDetected ? 'OK' : '—'}
                    </span>
                    <span className={wizardState.rightDetected ? 'text-teal-300' : 'text-slate-500'}>
                      ● R {wizardState.rightDetected ? 'OK' : '—'}
                    </span>
                    <span
                      className={
                        wizardState.scaleStatus === 'optimal' ? 'text-emerald-400' : 'text-amber-300'
                      }
                    >
                      DIST: {wizardState.scaleStatus.toUpperCase().replace('_', ' ')}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-slate-300">
                    <span>PINCH: {wizardState.livePinchRatio?.toFixed(2) ?? '—'}</span>
                    <span className="inline-flex items-center gap-1">
                      <Sun className="h-3.5 w-3.5 text-amber-400" />
                      {Math.round(telemetry.lightingScore * 100)}%
                    </span>
                    <span>{telemetry.fps} FPS</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Hold Capture Bar */}
            <div className="mt-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-cyan-200">{wizardState.statusMessage}</span>
                <span className="font-mono-tech text-slate-400">
                  {Math.round(wizardState.progress * 100)}%
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-teal-400 to-emerald-400 transition-all duration-150"
                  style={{ width: `${Math.round(wizardState.progress * 100)}%` }}
                />
              </div>
            </div>

            {/* Live Calibration Verification Sandbox (Step 4) */}
            {wizardState.step === 'SENSITIVITY_CHECK' && (
              <div className="mt-4 rounded-2xl border border-emerald-500/35 bg-emerald-500/5 p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-mono-tech text-emerald-300">
                    <Crosshair className="h-4 w-4" /> LIVE CALIBRATION VERIFICATION SANDBOX
                  </span>
                  <span className="font-mono-tech text-slate-300">
                    Verified Transfers: {testReticle.verifiedCount}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  Move your calibrated hand to grab the cyan ring on the left and drop it into the
                  emerald bay on the right to verify alignment before entering the OR.
                </p>
                <div className="relative mt-3 h-32 w-full overflow-hidden rounded-xl border border-slate-800 bg-[#040812]">
                  {/* Goal Bay */}
                  <div
                    className="absolute flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-dashed border-emerald-400/80 bg-emerald-500/10 font-mono-tech text-[9px] text-emerald-300"
                    style={{ left: '74%', top: '50%' }}
                  >
                    DROP
                  </div>
                  {/* Grabbable Target */}
                  <div
                    className="absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-cyan-300 bg-cyan-400/25 shadow-[0_0_16px_rgba(0,229,255,0.45)] transition-all duration-75"
                    style={{
                      left: `${testReticle.targetGrabbed ? testReticle.xPct : targetSlotRef.current.xPct}%`,
                      top: `${testReticle.targetGrabbed ? testReticle.yPct : targetSlotRef.current.yPct}%`,
                    }}
                  />
                  {/* Live Calibrated Hand Reticle */}
                  <div
                    className={`absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 transition-transform ${
                      testReticle.pinching
                        ? 'scale-75 border-emerald-300 bg-emerald-400'
                        : 'border-white bg-cyan-400/50'
                    }`}
                    style={{ left: `${testReticle.xPct}%`, top: `${testReticle.yPct}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Right 5 Cols: Guidance, Measured Constants & Sensitivity Controls */}
          <div className="space-y-5 lg:col-span-5">
            <div className="astra-glass rounded-3xl p-6">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-mono-tech text-xs uppercase tracking-widest text-cyan-400">
                  <Hand className="h-4 w-4" /> Active Step Guidance
                </span>
                <button
                  type="button"
                  onClick={() => {
                    wizardRef.current.reset();
                    wizardRef.current.setCameraStatus(
                      telemetry.cameraStatus === 'ready',
                      telemetry.lightingScore
                    );
                  }}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-cyan-300"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Restart
                </button>
              </div>
              <h1 className="font-display mt-3 text-xl font-bold text-white">
                {wizardState.instruction}
              </h1>

              {/* Live Pinch Threshold Bar */}
              <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                <div className="flex justify-between font-mono-tech text-[11px]">
                  <span className="text-slate-400">Live Pinch Aperture</span>
                  <span className="text-cyan-300">
                    {wizardState.livePinchRatio !== null
                      ? wizardState.livePinchRatio.toFixed(2)
                      : 'No hand'}
                  </span>
                </div>
                <div className="relative mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-75"
                    style={{
                      width: `${Math.min(100, Math.round((wizardState.livePinchRatio ?? 0) * 100))}%`,
                    }}
                  />
                  {activeProfile && (
                    <>
                      <div
                        title="Calibrated Grab Threshold"
                        className="absolute top-0 bottom-0 w-0.5 bg-emerald-300 shadow-[0_0_6px_#10b981]"
                        style={{
                          left: `${Math.min(98, Math.round(activeProfile.hands.right.pinchActivateThreshold * 100))}%`,
                        }}
                      />
                      <div
                        title="Calibrated Drop Threshold"
                        className="absolute top-0 bottom-0 w-0.5 bg-amber-300 shadow-[0_0_6px_#f59e0b]"
                        style={{
                          left: `${Math.min(98, Math.round(activeProfile.hands.right.pinchReleaseThreshold * 100))}%`,
                        }}
                      />
                    </>
                  )}
                </div>
                {activeProfile && (
                  <div className="mt-2 grid grid-cols-3 gap-2 font-mono-tech text-[10px] text-slate-400">
                    <span>Grab ≤ {activeProfile.hands.right.pinchActivateThreshold.toFixed(2)}</span>
                    <span>Drop ≥ {activeProfile.hands.right.pinchReleaseThreshold.toFixed(2)}</span>
                    <span>Scale {activeProfile.hands.right.neutralScale.toFixed(2)}</span>
                  </div>
                )}
              </div>

              {/* Tuning Sliders */}
              <div className="mt-5 space-y-4 border-t border-slate-800 pt-5">
                <div className="flex items-center gap-2 font-display text-sm font-semibold text-white">
                  <Sliders className="h-4 w-4 text-teal-400" /> Motion &amp; Smoothing Tuning
                </div>

                <div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">XY Movement Sensitivity</span>
                    <span className="font-mono-tech text-cyan-300">{sensitivity.toFixed(2)}×</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={2.0}
                    step={0.05}
                    value={sensitivity}
                    onChange={(e) => setSensitivity(Number(e.target.value))}
                    className="mt-1.5 w-full accent-cyan-400"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Relative Depth Proxy Gain</span>
                    <span className="font-mono-tech text-cyan-300">{depthSensitivity.toFixed(2)}×</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={1.8}
                    step={0.05}
                    value={depthSensitivity}
                    onChange={(e) => setDepthSensitivity(Number(e.target.value))}
                    className="mt-1.5 w-full accent-teal-400"
                  />
                </div>

                <div>
                  <span className="block text-xs text-slate-300">Stabilization Filter Algorithm</span>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {(
                      [
                        ['one_euro', 'One Euro'],
                        ['ema', 'EMA'],
                        ['kalman', 'Kalman'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setFilterAlgo(id)}
                        className={`rounded-xl border py-2 text-xs font-medium transition ${
                          filterAlgo === id
                            ? 'border-cyan-400/70 bg-cyan-500/15 text-cyan-200'
                            : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Proceed Actions */}
              <div className="mt-6 flex flex-col gap-2.5 border-t border-slate-800 pt-5">
                <button
                  type="button"
                  onClick={handleConfirmAndLaunch}
                  disabled={wizardState.step !== 'SENSITIVITY_CHECK' && wizardState.step !== 'COMPLETE'}
                  className={`inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition ${
                    wizardState.step === 'SENSITIVITY_CHECK' || wizardState.step === 'COMPLETE'
                      ? 'astra-glow-emerald bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 hover:brightness-110'
                      : 'cursor-not-allowed border border-slate-800 bg-slate-900 text-slate-500'
                  }`}
                >
                  Save Calibration &amp; Enter Operating Room
                  <ArrowRight className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={handleQuickDefaultLaunch}
                  className="rounded-full border border-slate-700/80 py-2.5 text-xs font-medium text-slate-300 transition hover:border-cyan-400/50 hover:text-white"
                >
                  Use Calibrated Defaults &amp; Enter Now
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
