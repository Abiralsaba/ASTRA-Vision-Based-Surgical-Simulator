import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Bone,
  Brain,
  Crosshair,
  Eye,
  Heart,
  Scissors,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  Wrench,
} from 'lucide-react';
import {
  OPERATION_MODULES,
  SURGICAL_SPECIALTIES,
  type SurgicalSpecialtySpec,
} from '@astra/simulation-engine';
import { useAstraStore } from '../store/useAstraStore';

function SpecialtyIcon({ kind, color }: { kind: SurgicalSpecialtySpec['anatomyIcon']; color: string }) {
  const props = { className: 'h-6 w-6', style: { color } };
  switch (kind) {
    case 'heart':
      return <Heart {...props} />;
    case 'brain':
      return <Brain {...props} />;
    case 'eye':
      return <Eye {...props} />;
    case 'bone':
      return <Bone {...props} />;
    case 'scalpel':
      return <Scissors {...props} />;
    case 'laparoscope':
      return <Crosshair {...props} />;
    case 'trauma':
      return <ShieldAlert {...props} />;
    case 'tooth':
      return <Sparkles {...props} />;
    case 'forceps':
    default:
      return <Wrench {...props} />;
  }
}

export function LibraryPage() {
  const [filter, setFilter] = useState<'all' | 'playable'>('all');
  const { localSessions } = useAstraStore();

  const completedModuleIds = new Set(
    localSessions.filter((s) => s.passed).map((s) => s.moduleId)
  );

  const visibleSpecialties = SURGICAL_SPECIALTIES.filter((spec) => {
    if (filter === 'all') return true;
    return OPERATION_MODULES.some((m) => m.specialtyId === spec.id && m.status === 'available');
  });

  const playableTotal = OPERATION_MODULES.filter((m) => m.status === 'available').length;

  return (
    <div className="min-h-screen bg-[#050811] pt-24 pb-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col justify-between gap-6 border-b border-slate-800/80 pb-8 md:flex-row md:items-end">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 font-mono-tech text-[11px] uppercase tracking-widest text-cyan-300">
              <Stethoscope className="h-3.5 w-3.5" /> Mission Selection Hub
            </div>
            <h1 className="font-display mt-3 text-3xl font-bold text-white sm:text-5xl">
              Surgical Simulation Library
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-400 sm:text-base">
              Choose a surgical specialty to enter operation briefings, calibrate bare-hand tracking,
              and train on verified simulations. Unfinished modules are transparently marked.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-slate-800 bg-slate-950/70 p-1">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                filter === 'all' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-white'
              }`}
            >
              All 9 Specialties
            </button>
            <button
              type="button"
              onClick={() => setFilter('playable')}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                filter === 'playable'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Playable Now ({playableTotal} Modules)
            </button>
          </div>
        </div>

        {/* Quick Playable Strip */}
        <div className="mt-8 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 font-mono-tech text-xs font-semibold uppercase tracking-wider text-emerald-300">
              <Activity className="h-4 w-4" /> Jump Directly Into Playable Core Modules
            </span>
            <span className="text-xs text-slate-400">
              {completedModuleIds.size}/{playableTotal} passed on this device
            </span>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {OPERATION_MODULES.filter((m) => m.status === 'available').map((mod, idx) => (
              <Link
                key={mod.id}
                to={`/briefing/${mod.id}`}
                className="group rounded-xl border border-slate-800 bg-[#091122] p-3.5 transition hover:border-emerald-400/50"
              >
                <div className="flex items-center justify-between font-mono-tech text-[10px]">
                  <span className="text-cyan-400">M0{idx + 1}</span>
                  <span className="text-emerald-400">{mod.difficulty}</span>
                </div>
                <p className="font-display mt-1.5 text-sm font-semibold text-white group-hover:text-emerald-300">
                  {mod.title}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">{mod.estimatedMinutes} min · Live</p>
              </Link>
            ))}
          </div>
        </div>

        {/* 9 Surgical Specialty Cards */}
        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {visibleSpecialties.map((spec, idx) => {
            const mods = OPERATION_MODULES.filter((m) => m.specialtyId === spec.id);
            const playable = mods.filter((m) => m.status === 'available');
            const completed = playable.filter((m) => completedModuleIds.has(m.id)).length;
            const progressPct = playable.length > 0 ? Math.round((completed / playable.length) * 100) : 0;

            return (
              <motion.div
                key={spec.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04, duration: 0.35 }}
              >
                <Link
                  to={`/library/${spec.id}`}
                  className="astra-glass group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl p-6 transition hover:-translate-y-1 hover:border-cyan-400/50"
                >
                  {/* Top visual glow strip */}
                  <div
                    aria-hidden
                    className="pointer-events-none absolute top-0 left-0 right-0 h-1 opacity-70"
                    style={{ background: `linear-gradient(90deg, ${spec.accentHex}, transparent)` }}
                  />

                  <div>
                    <div className="flex items-start justify-between">
                      <div
                        className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-700/80 bg-slate-900/90"
                        style={{ boxShadow: `0 0 24px ${spec.accentHex}22` }}
                      >
                        <SpecialtyIcon kind={spec.anatomyIcon} color={spec.accentHex} />
                      </div>

                      <div className="flex flex-col items-end gap-1">
                        {playable.length > 0 ? (
                          <span className="font-mono-tech rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                            {playable.length} PLAYABLE
                          </span>
                        ) : (
                          <span className="font-mono-tech rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-[10px] font-medium text-slate-400">
                            ROADMAP
                          </span>
                        )}
                        <span className="font-mono-tech text-[10px] text-slate-500">
                          {mods.length} total module{mods.length === 1 ? '' : 's'}
                        </span>
                      </div>
                    </div>

                    <h2 className="font-display mt-5 text-xl font-bold text-white group-hover:text-cyan-300">
                      {spec.name}
                    </h2>
                    <p className="mt-2 text-xs leading-relaxed text-slate-400">{spec.description}</p>
                  </div>

                  <div className="mt-6 border-t border-slate-800/80 pt-4">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">Difficulty: {spec.difficultyRange}</span>
                      <span className="font-mono-tech text-cyan-300">{progressPct}%</span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${progressPct}%`,
                          backgroundColor: spec.accentHex,
                        }}
                      />
                    </div>
                    <div className="mt-4 flex items-center justify-between text-xs font-semibold text-cyan-300">
                      <span>Explore Operations</span>
                      <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                    </div>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
