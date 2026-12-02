import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Hammer,
  Lock,
  Play,
  Sparkles,
} from 'lucide-react';
import {
  getModulesBySpecialty,
  getSpecialtyById,
  type ModuleAvailability,
} from '@astra/simulation-engine';
import { useAstraStore } from '../store/useAstraStore';

function StatusBadge({ status }: { status: ModuleAvailability }) {
  if (status === 'available') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 font-mono-tech text-[10px] font-semibold uppercase text-emerald-300">
        <Sparkles className="h-3 w-3" /> Playable
      </span>
    );
  }
  if (status === 'in_development') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-0.5 font-mono-tech text-[10px] font-semibold uppercase text-amber-300">
        <Hammer className="h-3 w-3" /> In Development
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-800/90 px-2.5 py-0.5 font-mono-tech text-[10px] font-semibold uppercase text-slate-400">
      <Lock className="h-3 w-3" /> Planned
    </span>
  );
}

export function SpecialtyPage() {
  const { specialtyId = 'basic-skills' } = useParams();
  const specialty = getSpecialtyById(specialtyId);
  const modules = getModulesBySpecialty(specialtyId);
  const { localSessions } = useAstraStore();

  if (!specialty) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#050811] pt-20 text-center">
        <h1 className="font-display text-2xl font-bold text-white">Specialty Not Found</h1>
        <Link to="/library" className="mt-4 text-sm text-cyan-400 hover:underline">
          ← Return to Simulation Library
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050811] pt-24 pb-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Link
          to="/library"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition hover:text-cyan-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to All 9 Specialties
        </Link>

        {/* Specialty Banner */}
        <div className="astra-glass mt-5 rounded-3xl p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span
                className="font-mono-tech text-xs font-semibold uppercase tracking-[0.22em]"
                style={{ color: specialty.accentHex }}
              >
                Surgical Specialty Track
              </span>
              <h1 className="font-display mt-2 text-3xl font-bold text-white sm:text-4xl">
                {specialty.name}
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-slate-300">{specialty.description}</p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-950/70 px-5 py-3 text-right">
              <p className="font-mono-tech text-xs text-slate-400">Difficulty Span</p>
              <p className="font-display text-sm font-semibold text-white">
                {specialty.difficultyRange}
              </p>
            </div>
          </div>
        </div>

        {/* Operation Cards */}
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          {modules.map((mod) => {
            const modSessions = localSessions.filter((s) => s.moduleId === mod.id);
            const bestScore =
              modSessions.length > 0 ? Math.max(...modSessions.map((s) => s.overallScore)) : null;
            const isPassed = modSessions.some((s) => s.passed);
            const isPlayable = mod.status === 'available';

            return (
              <div
                key={mod.id}
                className={`flex flex-col justify-between rounded-2xl border p-6 transition ${
                  isPlayable
                    ? 'astra-glass border-slate-700/80 hover:border-cyan-400/50'
                    : 'border-slate-800/80 bg-[#080e1c]/80 opacity-85'
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StatusBadge status={mod.status} />
                    <div className="flex items-center gap-3 font-mono-tech text-xs text-slate-400">
                      <span>{mod.difficulty}</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-cyan-400" /> {mod.estimatedMinutes} min
                      </span>
                    </div>
                  </div>

                  <h2 className="font-display mt-4 text-2xl font-bold text-white">{mod.title}</h2>
                  <p className="font-mono-tech mt-1 text-[11px] text-cyan-300/80">{mod.subtitle}</p>
                  <p className="mt-3 text-sm leading-relaxed text-slate-300">{mod.description}</p>

                  {/* Learning Objectives */}
                  <div className="mt-5">
                    <h3 className="font-mono-tech text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                      Learning Objectives
                    </h3>
                    <ul className="mt-2 space-y-1.5">
                      {mod.learningObjectives.slice(0, 3).map((obj) => (
                        <li key={obj} className="flex items-start gap-2 text-xs text-slate-300">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-400" />
                          <span>{obj}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Required Skills */}
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {mod.requiredSkills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full border border-slate-800 bg-slate-900/90 px-2.5 py-1 text-[11px] text-slate-300"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Footer metrics + CTA */}
                <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-800/80 pt-4">
                  <div className="flex items-center gap-4 text-xs">
                    <div>
                      <span className="block text-[10px] uppercase text-slate-500">Status</span>
                      <span className={isPassed ? 'font-semibold text-emerald-400' : 'text-slate-300'}>
                        {isPassed ? 'Completed' : modSessions.length > 0 ? 'Attempted' : 'Not started'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase text-slate-500">Personal Best</span>
                      <span className="font-mono-tech inline-flex items-center gap-1 font-semibold text-white">
                        <Award className="h-3.5 w-3.5 text-amber-400" />
                        {bestScore !== null ? `${bestScore.toFixed(1)}%` : '—'}
                      </span>
                    </div>
                  </div>

                  {isPlayable ? (
                    <Link
                      to={`/briefing/${mod.id}`}
                      className="astra-glow-emerald inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 px-5 py-2.5 text-xs font-semibold text-slate-950 transition hover:brightness-110"
                    >
                      <Play className="h-3.5 w-3.5 fill-slate-950" />
                      Start Operation
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="inline-flex cursor-not-allowed items-center gap-2 rounded-full border border-slate-700 bg-slate-900 px-5 py-2.5 text-xs font-medium text-slate-500"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      {mod.status === 'in_development' ? 'In Development' : 'Planned Release'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
