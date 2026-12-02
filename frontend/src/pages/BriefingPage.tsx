import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  GraduationCap,
  Hand,
  Play,
  ShieldCheck,
  Target,
  Wrench,
} from 'lucide-react';
import {
  getModuleById,
  getSpecialtyById,
  type TrainingMode,
} from '@astra/simulation-engine';
import { ModulePreview3D } from '../components/three/ModulePreview3D';
import { useAstraStore } from '../store/useAstraStore';

const MODE_META: Record<TrainingMode, { label: string; desc: string; badge: string }> = {
  guided: {
    label: 'Guided Mode',
    desc: 'Interactive prompts, highlighted targets, live gesture cues',
    badge: 'Recommended First Run',
  },
  practice: {
    label: 'Practice Mode',
    desc: 'Repeatable drills with gentle penalties',
    badge: 'Skill Building',
  },
  examination: {
    label: 'Examination Mode',
    desc: 'Minimal hints, strict timer & full error scoring',
    badge: 'Official Assessment',
  },
};

export function BriefingPage() {
  const { moduleId = 'basic-pick-place' } = useParams();
  const navigate = useNavigate();
  const mod = getModuleById(moduleId);
  const { selectedMode, setSelectedMode, isCalibrated } = useAstraStore();

  if (!mod) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#050811] pt-20">
        <h1 className="font-display text-2xl font-bold text-white">Operation Briefing Not Found</h1>
        <Link to="/library" className="mt-4 text-sm text-cyan-400 hover:underline">
          ← Return to Simulation Library
        </Link>
      </div>
    );
  }

  const specialty = getSpecialtyById(mod.specialtyId);

  const launch = (mode: TrainingMode, forceCalibration: boolean) => {
    setSelectedMode(mode);
    if (forceCalibration || !isCalibrated) {
      navigate(`/calibration/${mod.id}?mode=${mode}`);
    } else {
      navigate(`/simulate/${mod.id}?mode=${mode}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#050811] pt-24 pb-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to={`/library/${mod.specialtyId}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-cyan-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to {specialty?.name ?? 'Library'}
          </Link>
          <span className="font-mono-tech rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-[11px] text-cyan-300">
            PRE-OPERATIVE MISSION BRIEFING
          </span>
        </div>

        {/* Main Grid */}
        <div className="mt-6 grid gap-8 lg:grid-cols-12">
          {/* Left 7 Cols: Title, Scenario, Objectives, Instruments, Gestures */}
          <div className="space-y-6 lg:col-span-7">
            <div className="astra-glass rounded-3xl p-7">
              <div className="flex flex-wrap items-center gap-2.5 font-mono-tech text-xs">
                <span className="rounded-full bg-emerald-500/15 px-3 py-0.5 font-semibold text-emerald-300 border border-emerald-500/30">
                  {mod.difficulty}
                </span>
                <span className="inline-flex items-center gap-1 text-slate-300">
                  <Clock className="h-3.5 w-3.5 text-cyan-400" /> ~{mod.estimatedMinutes} min
                </span>
                <span className="text-slate-500">·</span>
                <span className="text-cyan-300">{mod.physicsTier}</span>
              </div>

              <h1 className="font-display mt-3 text-3xl font-bold text-white sm:text-4xl">
                {mod.title}
              </h1>
              <p className="font-mono-tech mt-1 text-xs text-cyan-400">{mod.subtitle}</p>
              <p className="mt-4 text-sm leading-relaxed text-slate-300">{mod.scenario}</p>

              <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs text-slate-400">
                <strong className="text-slate-200">Physics Disclosure: </strong>
                {mod.physicsDisclosure}
              </div>
            </div>

            {/* Learning Objectives & Success Conditions */}
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-800 bg-[#091122] p-5">
                <h2 className="font-display flex items-center gap-2 text-base font-semibold text-white">
                  <GraduationCap className="h-4 w-4 text-cyan-400" /> Learning Objectives
                </h2>
                <ul className="mt-3 space-y-2.5">
                  {mod.learningObjectives.map((obj) => (
                    <li key={obj} className="flex items-start gap-2 text-xs leading-relaxed text-slate-300">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-400" />
                      <span>{obj}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-[#091122] p-5">
                <h2 className="font-display flex items-center gap-2 text-base font-semibold text-white">
                  <Target className="h-4 w-4 text-emerald-400" /> Success Conditions
                </h2>
                <ul className="mt-3 space-y-2.5">
                  {mod.successConditions.map((cond) => (
                    <li key={cond} className="flex items-start gap-2 text-xs leading-relaxed text-slate-300">
                      <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span>{cond}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Virtual Surgical Instruments */}
            <div className="rounded-2xl border border-slate-800 bg-[#091122] p-6">
              <h2 className="font-display flex items-center gap-2 text-base font-semibold text-white">
                <Wrench className="h-4 w-4 text-cyan-400" /> Available Virtual Instruments
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {mod.instruments.map((inst) => (
                  <div
                    key={inst.name}
                    className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3.5"
                  >
                    <p className="font-display text-sm font-semibold text-white">{inst.name}</p>
                    <p className="mt-1 text-xs text-slate-400">{inst.role}</p>
                    <p className="font-mono-tech mt-2 text-[11px] text-cyan-300">
                      Activation: {inst.activationGesture}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Gesture Mapping Instructions */}
            <div className="rounded-2xl border border-slate-800 bg-[#091122] p-6">
              <h2 className="font-display flex items-center gap-2 text-base font-semibold text-white">
                <Hand className="h-4 w-4 text-teal-400" /> Bare-Hand Gesture Instructions
              </h2>
              <div className="mt-4 divide-y divide-slate-800/80">
                {mod.gestureInstructions.map((g) => (
                  <div key={g.gesture} className="flex flex-col justify-between gap-1 py-2.5 sm:flex-row sm:items-center">
                    <span className="font-mono-tech text-xs font-semibold text-cyan-300">
                      {g.gesture}
                    </span>
                    <span className="text-xs text-slate-300">{g.action}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right 5 Cols: Interactive 3D Preview, Assessment Weights, Safety, Launch Controls */}
          <div className="space-y-6 lg:col-span-5">
            <div className="astra-glass rounded-3xl p-6">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-mono-tech text-[11px] uppercase tracking-widest text-cyan-400">
                  Interactive 3D Workspace Preview
                </span>
                <span className="text-[11px] text-slate-500">Drag to rotate</span>
              </div>
              <ModulePreview3D kind={mod.previewAnatomy} />

              {/* Assessment Criteria Breakdown */}
              <div className="mt-5">
                <h3 className="font-mono-tech text-[11px] uppercase tracking-widest text-slate-400">
                  Transparent Assessment Rubric
                </h3>
                <div className="mt-3 space-y-2">
                  {(
                    [
                      ['Target Accuracy', mod.defaultWeights.accuracy],
                      ['Completion Rate', mod.defaultWeights.completion],
                      ['Hand Stability & Smoothness', mod.defaultWeights.stability],
                      ['Safety & Boundary Control', mod.defaultWeights.safety],
                      ['Time Efficiency', mod.defaultWeights.timeEfficiency],
                    ] as const
                  ).map(([label, weight]) => (
                    <div key={label}>
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-300">{label}</span>
                        <span className="font-mono-tech text-cyan-300">{Math.round(weight * 100)}%</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400"
                          style={{ width: `${weight * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Safety Boundaries */}
              <div className="mt-5 rounded-xl border border-amber-500/25 bg-amber-500/5 p-4">
                <h3 className="flex items-center gap-1.5 font-display text-xs font-semibold uppercase tracking-wider text-amber-300">
                  <AlertTriangle className="h-4 w-4" /> Safety Boundaries
                </h3>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                  {mod.safetyBoundaries.map((b) => (
                    <li key={b}>• {b}</li>
                  ))}
                </ul>
              </div>

              {/* Training Mode Selection */}
              <div className="mt-6">
                <h3 className="font-mono-tech text-[11px] uppercase tracking-widest text-slate-400">
                  Select Training Mode
                </h3>
                <div className="mt-2.5 grid gap-2">
                  {(['guided', 'practice', 'examination'] as TrainingMode[]).map((mode) => {
                    const meta = MODE_META[mode];
                    const active = selectedMode === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setSelectedMode(mode)}
                        className={`rounded-xl border p-3 text-left transition ${
                          active
                            ? 'border-cyan-400/70 bg-cyan-500/15'
                            : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-display text-sm font-semibold text-white">
                            {meta.label}
                          </span>
                          <span className="font-mono-tech text-[10px] text-cyan-300">{meta.badge}</span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-400">{meta.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-6 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => launch(selectedMode, true)}
                  className="astra-glow-emerald inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 px-6 py-3.5 text-sm font-semibold text-slate-950 transition hover:brightness-110"
                >
                  <Camera className="h-4 w-4" />
                  Start Calibration ({MODE_META[selectedMode].label})
                </button>
                <button
                  type="button"
                  onClick={() => launch(selectedMode, false)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-slate-700 bg-slate-900/70 px-6 py-3 text-xs font-semibold text-slate-200 transition hover:border-cyan-400/50 hover:text-white"
                >
                  <Play className="h-3.5 w-3.5 text-cyan-400" />
                  {isCalibrated
                    ? 'Enter Simulator Directly (Using Saved Calibration)'
                    : 'Enter Simulator (With Default / Demo Control Fallback)'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
