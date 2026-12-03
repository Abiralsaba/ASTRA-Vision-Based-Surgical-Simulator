import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Download,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Target,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  OPERATION_MODULES,
  getModuleById,
  type AssessmentReport,
} from '@astra/simulation-engine';
import { useAstraStore } from '../store/useAstraStore';
import { astraApi } from '../services/api';

/**
 * Deterministic 10 Hz Top-Down Surgical Trajectory Replay Player.
 */
function SessionReplayCanvas({ report }: { report: AssessmentReport }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [frameIdx, setFrameIdx] = useState(0);

  const frames = report.replay;

  useEffect(() => {
    if (!playing || frames.length <= 1) return;
    const id = window.setInterval(() => {
      setFrameIdx((prev) => {
        if (prev + 1 >= frames.length) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [playing, frames.length]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Grid
    ctx.strokeStyle = 'rgba(148,163,184,0.12)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    if (frames.length === 0) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '12px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('No motion keyframes recorded for this session.', w / 2, h / 2);
      return;
    }

    const toPx = (x: number, z: number) => ({
      px: w * 0.5 + x * (w * 0.85),
      py: h * 0.5 + z * (h * 0.85),
    });

    const drawTrail = (side: 'leftPos' | 'rightPos', color: string) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= Math.min(frameIdx, frames.length - 1); i++) {
        const pt = toPx(frames[i][side].x, frames[i][side].z);
        if (i === 0) ctx.moveTo(pt.px, pt.py);
        else ctx.lineTo(pt.px, pt.py);
      }
      ctx.stroke();

      const cur = frames[Math.min(frameIdx, frames.length - 1)][side];
      const cp = toPx(cur.x, cur.z);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cp.px, cp.py, 5.5, 0, Math.PI * 2);
      ctx.fill();
    };

    drawTrail('leftPos', '#00E5FF');
    drawTrail('rightPos', '#10B981');
  }, [frames, frameIdx]);

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#070d1b] p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="font-mono-tech text-xs uppercase tracking-wider text-cyan-300">
          10 Hz Kinematic Session Replay ({frames.length} keyframes)
        </span>
        <div className="flex items-center gap-2 font-mono-tech text-[11px] text-slate-400">
          <span className="text-cyan-400">● Left</span>
          <span className="text-emerald-400">● Right</span>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={520}
        height={210}
        className="w-full rounded-xl border border-slate-800/80 bg-[#040812]"
      />

      {frames.length > 0 && (
        <div className="mt-3 flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (frameIdx >= frames.length - 1) setFrameIdx(0);
              setPlaying((p) => !p);
            }}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-cyan-500 text-slate-950"
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <input
            type="range"
            min={0}
            max={Math.max(0, frames.length - 1)}
            value={frameIdx}
            onChange={(e) => {
              setPlaying(false);
              setFrameIdx(Number(e.target.value));
            }}
            className="flex-1 accent-cyan-400"
          />
          <span className="font-mono-tech text-xs text-slate-300">
            {((frames[Math.min(frameIdx, frames.length - 1)]?.tMs ?? 0) / 1000).toFixed(1)}s
          </span>
        </div>
      )}
    </div>
  );
}

export function ResultsPage() {
  const { sessionId = 'latest' } = useParams();
  const navigate = useNavigate();
  const { getReportById, localSessions, token } = useAstraStore();
  const [report, setReport] = useState<AssessmentReport | null>(() => getReportById(sessionId));
  const [highlightMistakes, setHighlightMistakes] = useState(false);
  const mistakesRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const local = getReportById(sessionId);
    if (local) {
      setReport(local);
      return;
    }
    if (token && /^\d+$/.test(sessionId)) {
      astraApi
        .getSessionById(sessionId, token)
        .then((res) => setReport(res.session.report))
        .catch(() => {});
    }
  }, [sessionId, getReportById, token]);

  const playableModules = useMemo(
    () => OPERATION_MODULES.filter((m) => m.status === 'available'),
    []
  );

  if (!report) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#050811] pt-20 text-center">
        <h1 className="font-display text-2xl font-bold text-white">No Session Report Available</h1>
        <p className="mt-2 text-sm text-slate-400">
          Complete a training module to generate deterministic performance metrics and replay data.
        </p>
        <Link
          to="/library"
          className="mt-5 rounded-full bg-emerald-500 px-6 py-2.5 text-xs font-semibold text-slate-950"
        >
          Go to Simulation Library
        </Link>
      </div>
    );
  }

  const mod = getModuleById(report.moduleId);
  const currentIdx = playableModules.findIndex((m) => m.id === report.moduleId);
  const nextModule = playableModules[(currentIdx + 1) % playableModules.length];

  const prevBest = localSessions
    .filter((s) => s.moduleId === report.moduleId)
    .reduce((max, s) => Math.max(max, s.overallScore), 0);
  const isPersonalBest = report.overallScore >= prevBest && prevBest > 0;

  const radarData = [
    { metric: 'Accuracy', score: report.subScores.accuracy },
    { metric: 'Speed', score: report.subScores.timeEfficiency },
    { metric: 'Stability', score: report.subScores.stability },
    { metric: 'Safety', score: report.subScores.safety },
    { metric: 'Completion', score: report.subScores.completion },
  ];

  const movementData = [
    { name: 'Accuracy', value: report.metrics.targetAccuracyPct },
    { name: 'Smoothness', value: report.metrics.movementSmoothnessPct },
    { name: 'Stability', value: report.metrics.handStabilityPct },
    { name: 'Economy', value: report.metrics.economyOfMotionPct },
  ];

  const mistakeEvents = report.events.filter((e) => e.severity === 'warning' || e.severity === 'error');

  const downloadBlob = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    downloadBlob(
      JSON.stringify(report, null, 2),
      `astra-session-${report.moduleId}-${Date.now()}.json`,
      'application/json'
    );
  };

  const handleExportCsv = () => {
    const m = report.metrics;
    const rows = [
      ['metric', 'value'],
      ['module_id', report.moduleId],
      ['mode', report.mode],
      ['overall_score', report.overallScore],
      ['grade', report.grade],
      ['passed', report.passed],
      ['completion_time_sec', (m.completionTimeMs / 1000).toFixed(2)],
      ['target_accuracy_pct', m.targetAccuracyPct],
      ['hand_stability_pct', m.handStabilityPct],
      ['movement_smoothness_pct', m.movementSmoothnessPct],
      ['economy_of_motion_pct', m.economyOfMotionPct],
      ['mean_path_deviation_mm', m.meanPathDeviationMm],
      ['dropped_objects', m.droppedObjects],
      ['instrument_collisions', m.instrumentCollisions],
      ['unintended_contacts', m.unintendedContacts],
    ];
    downloadBlob(
      rows.map((r) => r.join(',')).join('\n'),
      `astra-metrics-${report.moduleId}.csv`,
      'text/csv'
    );
  };

  return (
    <div className="min-h-screen bg-[#050811] pt-24 pb-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Top Score Reveal Hero */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="astra-glass relative overflow-hidden rounded-3xl p-8"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute -top-24 right-10 h-60 w-60 rounded-full bg-emerald-500/15 blur-3xl"
          />

          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2 font-mono-tech text-xs">
                <span
                  className={`rounded-full border px-3 py-0.5 font-semibold uppercase ${
                    report.passed
                      ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-amber-400/40 bg-amber-500/15 text-amber-300'
                  }`}
                >
                  {report.passed ? 'Objective Passed' : 'Needs Additional Practice'}
                </span>
                <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-0.5 uppercase text-cyan-300">
                  {report.mode} mode
                </span>
                {isPersonalBest && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-500/15 px-3 py-0.5 text-amber-300">
                    <Sparkles className="h-3 w-3" /> Personal Best
                  </span>
                )}
              </div>

              <h1 className="font-display mt-3 text-3xl font-bold text-white sm:text-4xl">
                {mod?.title ?? report.moduleId} — Session Report
              </h1>
              <p className="mt-2 text-xs text-slate-400">{report.disclaimer}</p>

              {/* Quick KPI Tiles */}
              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <span className="text-[10px] uppercase text-slate-400">Active Time</span>
                  <p className="font-mono-tech mt-1 flex items-center gap-1 text-lg font-bold text-white">
                    <Clock className="h-4 w-4 text-cyan-400" />
                    {(report.metrics.completionTimeMs / 1000).toFixed(1)}s
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <span className="text-[10px] uppercase text-slate-400">Completion</span>
                  <p className="font-mono-tech mt-1 flex items-center gap-1 text-lg font-bold text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    {report.metrics.taskCompletionRatePct}%
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <span className="text-[10px] uppercase text-slate-400">Accuracy</span>
                  <p className="font-mono-tech mt-1 flex items-center gap-1 text-lg font-bold text-cyan-300">
                    <Target className="h-4 w-4" />
                    {report.metrics.targetAccuracyPct}%
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <span className="text-[10px] uppercase text-slate-400">Mistakes</span>
                  <p className="font-mono-tech mt-1 flex items-center gap-1 text-lg font-bold text-amber-300">
                    <AlertTriangle className="h-4 w-4" />
                    {mistakeEvents.length}
                  </p>
                </div>
              </div>
            </div>

            {/* Animated Overall Score Ring */}
            <div className="flex flex-col items-center justify-center lg:col-span-5">
              <div className="relative flex h-44 w-44 items-center justify-center rounded-full border-4 border-cyan-500/30 bg-slate-950/80 shadow-[0_0_50px_rgba(0,229,255,0.2)]">
                <div className="text-center">
                  <span className="font-mono-tech block text-[11px] uppercase tracking-widest text-slate-400">
                    Overall Score
                  </span>
                  <span className="font-display text-5xl font-bold text-white">
                    {report.overallScore.toFixed(0)}
                  </span>
                  <span className="font-mono-tech block text-xs font-semibold text-emerald-400">
                    GRADE {report.grade}
                  </span>
                </div>
              </div>
              <p className="font-mono-tech mt-3 text-xs text-slate-400">
                Personal Record: {Math.max(prevBest, report.overallScore).toFixed(1)}%
              </p>
            </div>
          </div>

          {/* 4 Required Actions */}
          <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-slate-800 pt-6">
            <button
              type="button"
              onClick={() => navigate(`/simulate/${report.moduleId}?mode=${report.mode}`)}
              className="astra-glow-emerald inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 px-6 py-2.5 text-xs font-semibold text-slate-950"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Retry Operation
            </button>
            <button
              type="button"
              onClick={() => {
                setHighlightMistakes(true);
                mistakesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
              className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-500/10 px-5 py-2.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20"
            >
              <ShieldAlert className="h-3.5 w-3.5" /> Review Mistakes ({mistakeEvents.length})
            </button>
            {nextModule && (
              <Link
                to={`/briefing/${nextModule.id}`}
                className="inline-flex items-center gap-2 rounded-full border border-cyan-500/40 bg-cyan-500/10 px-5 py-2.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
              >
                Next: {nextModule.title} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
            <Link
              to="/library"
              className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900 px-5 py-2.5 text-xs font-semibold text-slate-200 hover:border-slate-500"
            >
              Return to Simulation Library
            </Link>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-950 px-4 py-2.5 text-xs font-medium text-slate-300 hover:border-cyan-400/50 hover:text-white"
            >
              <Download className="h-3.5 w-3.5 text-cyan-400" /> Export JSON
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-950 px-4 py-2.5 text-xs font-medium text-slate-300 hover:border-emerald-400/50 hover:text-white"
            >
              <Download className="h-3.5 w-3.5 text-emerald-400" /> Export CSV
            </button>
          </div>
        </motion.div>

        {/* Charts + Kinematic Replay */}
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <div className="astra-glass rounded-2xl p-6">
            <h2 className="font-display text-lg font-semibold text-white">
              Weighted Performance Profile
            </h2>
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid stroke="#1e293b" />
                  <PolarAngleAxis dataKey="metric" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                  <Radar dataKey="score" stroke="#00E5FF" fill="#00E5FF" fillOpacity={0.28} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b1324',
                      border: '1px solid #1e293b',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="astra-glass rounded-2xl p-6">
            <h2 className="font-display text-lg font-semibold text-white">
              Movement & Stability Analysis
            </h2>
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={movementData}>
                  <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b1324',
                      border: '1px solid #1e293b',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="value" fill="#14B8A6" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 font-mono-tech text-[11px] text-slate-400">
              <span>Path: {report.metrics.totalPathLengthM} m</span>
              <span>Mean Dev: {report.metrics.meanPathDeviationMm} mm</span>
              <span>Drops: {report.metrics.droppedObjects}</span>
            </div>
          </div>
        </div>

        {/* Replay + Grounded Coaching Feedback + Mistake Breakdown */}
        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <SessionReplayCanvas report={report} />

            {/* Grounded Improvement Suggestions */}
            <div className="astra-glass mt-6 rounded-2xl p-6">
              <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-white">
                <Award className="h-5 w-5 text-emerald-400" /> Telemetry-Grounded Improvement
                Recommendations
              </h2>
              <ul className="mt-4 space-y-2.5">
                {report.feedback.map((tip, idx) => (
                  <li
                    key={idx}
                    className="rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-xs leading-relaxed text-slate-200"
                  >
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div
            ref={mistakesRef}
            className={`astra-glass rounded-2xl p-6 lg:col-span-5 transition ${
              highlightMistakes ? 'border-amber-400/70 ring-2 ring-amber-400/20' : ''
            }`}
          >
            <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-white">
              <AlertTriangle className="h-5 w-5 text-amber-400" /> Mistake & Event Breakdown
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Chronological record of collisions, drops, tracking pauses, and boundary alerts.
            </p>

            <div className="mt-4 max-h-96 space-y-2 overflow-y-auto pr-1">
              {mistakeEvents.length === 0 ? (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200">
                  Zero safety warnings, drops, or collisions recorded during this session.
                </div>
              ) : (
                mistakeEvents.map((ev, i) => (
                  <div
                    key={i}
                    className={`rounded-xl border p-3 text-xs ${
                      ev.severity === 'error'
                        ? 'border-rose-500/35 bg-rose-500/10 text-rose-200'
                        : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono-tech text-[10px] opacity-80">
                      <span>{ev.type.toUpperCase()}</span>
                      <span>{(ev.timestampMs / 1000).toFixed(1)}s</span>
                    </div>
                    <p className="mt-1">{ev.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
