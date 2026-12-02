import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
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
import { useAstraStore } from '../store/useAstraStore';

const STEP_LABELS = [
  { key: 'CAMERA_CHECK', label: '1. Camera & Light' },
  { key: 'NEUTRAL_POSE', label: '2. Open Hand Baseline' },
  { key: 'PINCH_POSE', label: '3. Pinch Threshold' },
  { key: 'SENSITIVITY_CHECK', label: '4. Sensitivity & Filter' },
];

export function CalibrationPage() {
  const { moduleId = 'basic-pick-place' } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const mod = getModuleById(moduleId);
  const mode = searchParams.get('mode') || 'guided';

  const { calibration, setCalibration } = useAstraStore();
  const { videoRef, latestRef, telemetry, retryCamera } = useHandTracking(true);

  const wizardRef = useRef<CalibrationWizardEngine>(new CalibrationWizardEngine(1400));
  const extractorRef = useRef<DualHandVisionPipeline>(new DualHandVisionPipeline());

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
    lightingScore: 0.85,
    stableHoldMs: 0,
    requiredHoldMs: 1400,
    profile: null,
  });

  const [overlayHands, setOverlayHands] = useState<{
    left: Landmark3D[];
    right: Landmark3D[];
    leftPinch: boolean;
    rightPinch: boolean;
  }>({ left: [], right: [], leftPinch: false, rightPinch: false });

  useEffect(() => {
    wizardRef.current.setCameraStatus(telemetry.cameraStatus === 'ready', telemetry.lightingScore);
  }, [telemetry.cameraStatus, telemetry.lightingScore]);

  useEffect(() => {
    wizardRef.current.setTuning(sensitivity, depthSensitivity, filterAlgo);
  }, [sensitivity, depthSensitivity, filterAlgo]);

  useEffect(() => {
    let mounted = true;
    let raf = 0;

    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!mounted) return;
      const now = performance.now();
      const raw = extractorRef.current.extractRawFeatures(latestRef.current.detections, now);
      const next = wizardRef.current.update(raw.left, raw.right, now, false);
      setWizardState(next);
      setOverlayHands({
        left: raw.left?.landmarks ?? [],
        right: raw.right?.landmarks ?? [],
        leftPinch: Boolean(raw.left && raw.left.normalizedPinchRatio < 0.36),
        rightPinch: Boolean(raw.right && raw.right.normalizedPinchRatio < 0.36),
      });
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
            100% LOCAL WEBCAM CALIBRATION · ZERO VIDEO UPLOAD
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
          {/* Left 7 Cols: Mirrored Live Webcam + 21-Landmark Overlay */}
          <div className="astra-glass overflow-hidden rounded-3xl p-4 lg:col-span-7">
            <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#03060d]">
              <video
                ref={videoRef}
                playsInline
                muted
                className="h-full w-full -scale-x-100 object-cover opacity-90"
              />
              <div className="absolute inset-0">
                <HandOverlayCanvas
                  leftLandmarks={overlayHands.left}
                  rightLandmarks={overlayHands.right}
                  leftPinching={overlayHands.leftPinch}
                  rightPinching={overlayHands.rightPinch}
                  showSafeBox
                />
              </div>

              {/* Camera Status / Error Overlay */}
              {telemetry.cameraStatus !== 'ready' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 p-6 text-center backdrop-blur-sm">
                  {telemetry.cameraStatus === 'requesting' || telemetry.cameraStatus === 'loading_model' ? (
                    <>
                      <Camera className="h-10 w-10 animate-pulse text-cyan-400" />
                      <p className="font-display mt-3 text-base font-semibold text-white">
                        {telemetry.cameraStatus === 'requesting'
                          ? 'Requesting Webcam Permission...'
                          : 'Loading Self-Hosted MediaPipe WASM Model...'}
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
                          Continue with Synthetic / Pointer Fallback
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Bottom Telemetry Strip */}
              <div className="absolute right-3 bottom-3 left-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-950/80 px-3 py-2 font-mono-tech text-[11px] backdrop-blur-md">
                <div className="flex items-center gap-3">
                  <span className={wizardState.leftDetected ? 'text-cyan-300' : 'text-slate-500'}>
                    ● LEFT {wizardState.leftDetected ? 'LOCKED' : '—'}
                  </span>
                  <span className={wizardState.rightDetected ? 'text-teal-300' : 'text-slate-500'}>
                    ● RIGHT {wizardState.rightDetected ? 'LOCKED' : '—'}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-slate-300">
                  <span className="inline-flex items-center gap-1">
                    <Sun className="h-3.5 w-3.5 text-amber-400" />
                    Light {Math.round(telemetry.lightingScore * 100)}%
                  </span>
                  <span>{telemetry.fps} FPS</span>
                  {telemetry.delegate && <span className="text-emerald-400">{telemetry.delegate}</span>}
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
          </div>

          {/* Right 5 Cols: Guidance & Sensitivity Controls */}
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
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Calibration measures your palm anchor, apparent hand scale (relative depth baseline),
                neutral wrist axis, and personalized thumb-index hysteresis thresholds.
              </p>

              {/* Tuning Sliders */}
              <div className="mt-6 space-y-4 border-t border-slate-800 pt-5">
                <div className="flex items-center gap-2 font-display text-sm font-semibold text-white">
                  <Sliders className="h-4 w-4 text-teal-400" /> Motion & Smoothing Tuning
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
                  Save Calibration & Enter Operating Room
                  <ArrowRight className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={handleQuickDefaultLaunch}
                  className="rounded-full border border-slate-700/80 py-2.5 text-xs font-medium text-slate-300 transition hover:border-cyan-400/50 hover:text-white"
                >
                  Use Calibrated Defaults & Enter Now
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
