import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Award,
  CheckCircle2,
  ClipboardList,
  Clock,
  Cpu,
  Download,
  Play,
  Plus,
  Save,
  ShieldCheck,
  Sliders,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  OPERATION_MODULES,
  getModuleById,
  type AssessmentWeights,
} from '@astra/simulation-engine';
import {
  astraApi,
  type InstructorDashboardPayload,
  type LeaderboardEntry,
  type StudentDashboardPayload,
} from '../services/api';
import { useAstraStore } from '../store/useAstraStore';

export function DashboardPage() {
  const { user, token, localSessions } = useAstraStore();
  const [studentData, setStudentData] = useState<StudentDashboardPayload | null>(null);
  const [instructorData, setInstructorData] = useState<InstructorDashboardPayload | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusToast, setStatusToast] = useState<string | null>(null);

  // Instructor assignment form state
  const [assignStudentId, setAssignStudentId] = useState<number>(0);
  const [assignModuleId, setAssignModuleId] = useState('basic-pick-place');
  const [assignTargetScore, setAssignTargetScore] = useState(80);
  const [assignNotes, setAssignNotes] = useState('Complete in Guided Mode, then Examination Mode.');

  // Instructor criteria editor state
  const [editCriteriaModule, setEditCriteriaModule] = useState('basic-pick-place');
  const [editWeights, setEditWeights] = useState<AssessmentWeights>({
    accuracy: 0.3,
    timeEfficiency: 0.15,
    stability: 0.2,
    safety: 0.15,
    completion: 0.2,
  });
  const [editPassing, setEditPassing] = useState(70);

  const playableModules = OPERATION_MODULES.filter((m) => m.status === 'available');

  const fetchDashboard = async () => {
    if (!token || !user) return;
    setLoading(true);
    try {
      if (user.role === 'instructor' || user.role === 'admin') {
        const res = await astraApi.getInstructorDashboard(token);
        setInstructorData(res);
        if (res.students.length > 0 && assignStudentId === 0) {
          setAssignStudentId(res.students[0].id);
        }
        const matched = res.criteria.find((c) => c.moduleId === editCriteriaModule);
        if (matched) {
          setEditWeights(matched.weights);
          setEditPassing(matched.passingScore);
        }
      } else {
        const res = await astraApi.getStudentDashboard(token);
        setStudentData(res);
      }
    } catch {
      // Gracefully keep local data fallback
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchDashboard();
    astraApi
      .getLeaderboard()
      .then((res) => setLeaderboard(res.entries))
      .catch(() => {});
  }, [token, user?.id, user?.role]);

  const handleExportCohortCsv = async () => {
    if (!token) return;
    try {
      const csv = await astraApi.exportInstructorCsv(token);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `astra-cohort-report-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusToast('Exported cohort telemetry report as CSV.');
    } catch (err) {
      setStatusToast(err instanceof Error ? err.message : 'Failed to export CSV');
    }
  };

  const handleAssignModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !assignStudentId) return;
    try {
      await astraApi.createAssignment(
        {
          studentId: assignStudentId,
          moduleId: assignModuleId,
          targetScore: assignTargetScore,
          notes: assignNotes,
        },
        token
      );
      setStatusToast('Training module assigned successfully.');
      void fetchDashboard();
    } catch (err) {
      setStatusToast(err instanceof Error ? err.message : 'Failed to create assignment');
    }
  };

  const handleSaveCriteria = async () => {
    if (!token) return;
    try {
      await astraApi.updateAssessmentCriteria(
        editCriteriaModule,
        { weights: editWeights, passingScore: editPassing },
        token
      );
      setStatusToast(`Updated assessment weights for ${editCriteriaModule}.`);
      void fetchDashboard();
    } catch (err) {
      setStatusToast(err instanceof Error ? err.message : 'Failed to save criteria');
    }
  };

  // ==================== INSTRUCTOR ROLE-BASED DASHBOARD ====================
  if (user && (user.role === 'instructor' || user.role === 'admin')) {
    return (
      <div className="min-h-screen bg-[#050811] pt-24 pb-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
            <div>
              <span className="inline-flex items-center gap-1.5 font-mono-tech text-xs uppercase tracking-widest text-teal-400">
                <ShieldCheck className="h-4 w-4" /> Instructor Command Portal (RBAC Verified)
              </span>
              <h1 className="font-display mt-2 text-3xl font-bold text-white">
                {user.fullName} — Cohort Training Oversight
              </h1>
              <p className="mt-1 text-xs text-slate-400">
                Monitor student progression, assign modules, inspect session telemetry, and tune
                assessment criteria weights.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void handleExportCohortCsv()}
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20"
              >
                <Download className="h-3.5 w-3.5" /> Export Cohort CSV
              </button>
              <Link
                to="/diagnostics"
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/50"
              >
                <Cpu className="h-3.5 w-3.5 text-cyan-400" /> CV Filter Lab
              </Link>
              <Link
                to="/library"
                className="rounded-full border border-cyan-500/40 bg-cyan-500/10 px-5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
              >
                Preview Simulator Modules
              </Link>
            </div>
          </div>

          {statusToast && (
            <div className="mt-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
              {statusToast}
            </div>
          )}

          {/* Cohort Summary KPIs */}
          <div className="mt-6 grid gap-4 sm:grid-cols-4">
            <div className="astra-glass rounded-2xl p-5">
              <span className="text-xs text-slate-400">Active Trainees</span>
              <p className="font-display mt-1 flex items-center gap-2 text-3xl font-bold text-white">
                <Users className="h-6 w-6 text-cyan-400" />
                {instructorData?.students.length ?? 0}
              </p>
            </div>
            <div className="astra-glass rounded-2xl p-5">
              <span className="text-xs text-slate-400">Recorded Sessions</span>
              <p className="font-display mt-1 text-3xl font-bold text-emerald-300">
                {instructorData?.recentSessions.length ?? 0}
              </p>
            </div>
            <div className="astra-glass rounded-2xl p-5">
              <span className="text-xs text-slate-400">Active Assignments</span>
              <p className="font-display mt-1 text-3xl font-bold text-cyan-300">
                {instructorData?.assignments.length ?? 0}
              </p>
            </div>
            <div className="astra-glass rounded-2xl p-5">
              <span className="text-xs text-slate-400">Cohort Avg Score</span>
              <p className="font-display mt-1 text-3xl font-bold text-white">
                {instructorData && instructorData.students.length > 0
                  ? `${(
                      instructorData.students.reduce((s, st) => s + st.averageScore, 0) /
                      instructorData.students.length
                    ).toFixed(1)}%`
                  : '—'}
              </p>
            </div>
          </div>

          {/* Student Performance Comparison Table */}
          <div className="astra-glass mt-8 overflow-hidden rounded-2xl p-6">
            <h2 className="font-display text-lg font-semibold text-white">
              Student Progress & Performance Comparison
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 font-mono-tech text-[11px] uppercase text-slate-400">
                  <tr>
                    <th className="py-3 pr-4">Student</th>
                    <th className="py-3 pr-4">Institution</th>
                    <th className="py-3 pr-4">Sessions</th>
                    <th className="py-3 pr-4">Modules Passed</th>
                    <th className="py-3 pr-4">Avg Score</th>
                    <th className="py-3">Best Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {(instructorData?.students ?? []).map((st) => (
                    <tr key={st.id} className="hover:bg-slate-900/40">
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-white">{st.fullName}</p>
                        <p className="text-[11px] text-slate-400">{st.email}</p>
                      </td>
                      <td className="py-3 pr-4 text-slate-300">{st.institution || '—'}</td>
                      <td className="font-mono-tech py-3 pr-4 text-slate-200">{st.sessionsCount}</td>
                      <td className="font-mono-tech py-3 pr-4 text-emerald-300">
                        {st.completedModules}/{playableModules.length}
                      </td>
                      <td className="font-mono-tech py-3 pr-4 text-cyan-300">
                        {st.averageScore.toFixed(1)}%
                      </td>
                      <td className="font-mono-tech py-3 font-semibold text-white">
                        {st.bestScore.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Assign Module + Assessment Criteria Configuration */}
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            {/* Assign Training Module */}
            <form onSubmit={handleAssignModule} className="astra-glass rounded-2xl p-6">
              <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-white">
                <ClipboardList className="h-5 w-5 text-cyan-400" /> Assign Training Module
              </h2>
              <div className="mt-4 space-y-3 text-xs">
                <div>
                  <label className="block text-slate-300">Student</label>
                  <select
                    value={assignStudentId}
                    onChange={(e) => setAssignStudentId(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-950 p-2.5 text-white"
                  >
                    {(instructorData?.students ?? []).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.fullName} ({s.email})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300">Module</label>
                  <select
                    value={assignModuleId}
                    onChange={(e) => setAssignModuleId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-950 p-2.5 text-white"
                  >
                    {playableModules.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300">Target Passing Score (%)</label>
                  <input
                    type="number"
                    min={50}
                    max={100}
                    value={assignTargetScore}
                    onChange={(e) => setAssignTargetScore(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-950 p-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300">Instructor Notes</label>
                  <input
                    type="text"
                    value={assignNotes}
                    onChange={(e) => setAssignNotes(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-950 p-2.5 text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-5 py-2.5 font-semibold text-slate-950"
                >
                  <Plus className="h-4 w-4" /> Assign to Student
                </button>
              </div>
            </form>

            {/* Assessment Criteria Editor */}
            <div className="astra-glass rounded-2xl p-6">
              <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-white">
                <Sliders className="h-5 w-5 text-teal-400" /> Configure Assessment Rubric Weights
              </h2>
              <div className="mt-4 space-y-3 text-xs">
                <select
                  value={editCriteriaModule}
                  onChange={(e) => {
                    const id = e.target.value;
                    setEditCriteriaModule(id);
                    const matched = instructorData?.criteria.find((c) => c.moduleId === id);
                    if (matched) {
                      setEditWeights(matched.weights);
                      setEditPassing(matched.passingScore);
                    }
                  }}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 p-2.5 text-white"
                >
                  {playableModules.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>

                {(
                  [
                    ['accuracy', 'Accuracy Weight'],
                    ['timeEfficiency', 'Time Efficiency Weight'],
                    ['stability', 'Stability & Smoothness Weight'],
                    ['safety', 'Safety & Collisions Weight'],
                    ['completion', 'Completion Weight'],
                  ] as const
                ).map(([k, label]) => (
                  <div key={k}>
                    <div className="flex justify-between">
                      <span className="text-slate-300">{label}</span>
                      <span className="font-mono-tech text-cyan-300">
                        {Math.round(editWeights[k] * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.05}
                      max={0.6}
                      step={0.05}
                      value={editWeights[k]}
                      onChange={(e) =>
                        setEditWeights((w) => ({ ...w, [k]: Number(e.target.value) }))
                      }
                      className="w-full accent-cyan-400"
                    />
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() => void handleSaveCriteria()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500 px-5 py-2.5 font-semibold text-slate-950"
                >
                  <Save className="h-4 w-4" /> Save Rubric Weights
                </button>
              </div>
            </div>
          </div>

          {/* Recent Cohort Sessions Review */}
          <div className="astra-glass mt-8 rounded-2xl p-6">
            <h2 className="font-display text-lg font-semibold text-white">
              Recent Cohort Session Reviews
            </h2>
            <div className="mt-4 divide-y divide-slate-800/80 text-xs">
              {(instructorData?.recentSessions ?? []).map((s) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <span className="font-semibold text-white">{s.studentName}</span>
                    <span className="mx-2 text-slate-600">·</span>
                    <span className="text-cyan-300">
                      {getModuleById(s.moduleId)?.title ?? s.moduleId}
                    </span>
                    <span className="ml-2 rounded bg-slate-800 px-1.5 py-0.5 font-mono-tech text-[10px] uppercase text-slate-300">
                      {s.mode}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 font-mono-tech">
                    <span className="text-emerald-300">Score: {s.overallScore.toFixed(1)}%</span>
                    <span className="text-slate-400">{(s.completionTimeMs / 1000).toFixed(1)}s</span>
                    <Link to={`/results/${s.id}`} className="text-cyan-400 hover:underline">
                      Inspect Report →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== STUDENT DASHBOARD (AUTHENTICATED OR LOCAL SESSION SUMMARY) ====================
  const sessions = studentData?.recentSessions ?? localSessions;
  const completedModulesCount =
    studentData?.stats.uniqueModulesCompleted ??
    new Set(localSessions.filter((s) => s.passed).map((s) => s.moduleId)).size;
  const avgScore =
    studentData?.stats.averageScore ??
    (sessions.length > 0
      ? Math.round((sessions.reduce((acc, s) => acc + s.overallScore, 0) / sessions.length) * 10) / 10
      : 0);

  const trendData = [...sessions]
    .reverse()
    .slice(-10)
    .map((s, idx) => ({
      run: `#${idx + 1}`,
      score: s.overallScore,
      accuracy: s.targetAccuracyPct,
    }));

  const recommended = playableModules.filter(
    (m) => !sessions.some((s) => s.moduleId === m.id && s.passed)
  );

  return (
    <div className="min-h-screen bg-[#050811] pt-24 pb-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Profile Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-500/35 bg-cyan-500/10 text-cyan-300">
              <User className="h-7 w-7" />
            </div>
            <div>
              <span className="font-mono-tech text-[11px] uppercase tracking-widest text-cyan-400">
                {user ? `${user.institution || 'ASTRA Academy'} · Student Profile` : 'Local Guest Telemetry'}
              </span>
              <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
                {user ? user.fullName : 'Surgical Trainee Dashboard'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/diagnostics"
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/50"
            >
              <Cpu className="h-3.5 w-3.5 text-cyan-400" /> Filter Diagnostics
            </Link>
            {!user && (
              <Link
                to="/auth"
                className="rounded-full border border-cyan-500/40 bg-cyan-500/10 px-5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
              >
                Sign In to Sync with MySQL
              </Link>
            )}
            <Link
              to="/library"
              className="astra-glow-emerald inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 px-5 py-2.5 text-xs font-semibold text-slate-950"
            >
              <Play className="h-3.5 w-3.5 fill-slate-950" /> Launch Training
            </Link>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="astra-glass rounded-2xl p-5">
            <span className="text-xs text-slate-400">Modules Mastered</span>
            <p className="font-display mt-1 flex items-center gap-2 text-3xl font-bold text-emerald-300">
              <CheckCircle2 className="h-6 w-6" />
              {completedModulesCount}/{playableModules.length}
            </p>
          </div>
          <div className="astra-glass rounded-2xl p-5">
            <span className="text-xs text-slate-400">Completed Simulations</span>
            <p className="font-display mt-1 flex items-center gap-2 text-3xl font-bold text-white">
              <Activity className="h-6 w-6 text-cyan-400" />
              {studentData?.stats.completedSessions ?? sessions.length}
            </p>
          </div>
          <div className="astra-glass rounded-2xl p-5">
            <span className="text-xs text-slate-400">Average Score</span>
            <p className="font-display mt-1 flex items-center gap-2 text-3xl font-bold text-cyan-300">
              <Trophy className="h-6 w-6 text-amber-400" />
              {sessions.length > 0 ? `${avgScore.toFixed(1)}%` : '—'}
            </p>
          </div>
          <div className="astra-glass rounded-2xl p-5">
            <span className="text-xs text-slate-400">Active Training Time</span>
            <p className="font-display mt-1 flex items-center gap-2 text-3xl font-bold text-white">
              <Clock className="h-6 w-6 text-teal-400" />
              {studentData
                ? `${studentData.stats.totalTrainingMinutes}m`
                : `${Math.round(sessions.reduce((a, s) => a + s.completionTimeMs, 0) / 60000)}m`}
            </p>
          </div>
        </div>

        {/* Performance History Chart + Instructor Assignments */}
        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          <div className="astra-glass rounded-2xl p-6 lg:col-span-7">
            <h2 className="font-display text-lg font-semibold text-white">
              Skill Progression History
            </h2>
            {loading ? (
              <p className="mt-6 text-xs text-slate-400">Loading telemetry history...</p>
            ) : trendData.length === 0 ? (
              <p className="mt-6 text-xs text-slate-400">
                Complete your first simulation module to plot real score & accuracy progression.
              </p>
            ) : (
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendData}>
                    <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                    <XAxis dataKey="run" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0b1324',
                        border: '1px solid #1e293b',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                    />
                    <Line type="monotone" dataKey="score" stroke="#00E5FF" strokeWidth={2.5} dot={{ r: 4 }} />
                    <Line type="monotone" dataKey="accuracy" stroke="#10B981" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="astra-glass rounded-2xl p-6 lg:col-span-5">
            <h2 className="font-display text-lg font-semibold text-white">
              {studentData?.assignments.length ? 'Instructor Assignments' : 'Recommended Next Modules'}
            </h2>
            <div className="mt-4 space-y-3">
              {studentData?.assignments.length
                ? studentData.assignments.map((a) => (
                    <div
                      key={a.id}
                      className="rounded-xl border border-cyan-500/25 bg-cyan-500/5 p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-white">
                          {getModuleById(a.moduleId)?.title ?? a.moduleId}
                        </span>
                        <span className="font-mono-tech text-[10px] text-cyan-300">
                          Target ≥ {a.targetScore}%
                        </span>
                      </div>
                      <p className="mt-1 text-slate-400">
                        Assigned by {a.instructorName} · {a.notes}
                      </p>
                      <Link
                        to={`/briefing/${a.moduleId}`}
                        className="mt-2 inline-block font-semibold text-emerald-300 hover:underline"
                      >
                        Launch Assigned Module →
                      </Link>
                    </div>
                  ))
                : (recommended.length > 0 ? recommended : playableModules).slice(0, 3).map((m) => (
                    <Link
                      key={m.id}
                      to={`/briefing/${m.id}`}
                      className="block rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 transition hover:border-cyan-400/50"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display text-sm font-semibold text-white">
                          {m.title}
                        </span>
                        <span className="font-mono-tech text-[10px] text-cyan-300">
                          {m.difficulty}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">{m.subtitle}</p>
                    </Link>
                  ))}
            </div>
          </div>
        </div>

        {/* Recent Simulations & Achievements */}
        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          <div className="astra-glass rounded-2xl p-6 lg:col-span-7">
            <h2 className="font-display text-lg font-semibold text-white">Recent Training Sessions</h2>
            <div className="mt-4 divide-y divide-slate-800/80 text-xs">
              {sessions.length === 0 ? (
                <p className="py-4 text-slate-400">No training sessions recorded yet.</p>
              ) : (
                sessions.slice(0, 8).map((s) => (
                  <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <span className="font-semibold text-white">
                        {getModuleById(s.moduleId)?.title ?? s.moduleId}
                      </span>
                      <span className="ml-2 rounded bg-slate-800 px-1.5 py-0.5 font-mono-tech text-[10px] uppercase text-cyan-300">
                        {s.mode}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 font-mono-tech">
                      <span className={s.passed ? 'text-emerald-300' : 'text-amber-300'}>
                        {s.overallScore.toFixed(1)}% ({s.grade})
                      </span>
                      <span className="text-slate-400">{(s.completionTimeMs / 1000).toFixed(1)}s</span>
                      <Link to={`/results/${s.id}`} className="text-cyan-400 hover:underline">
                        Report →
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="astra-glass rounded-2xl p-6 lg:col-span-5">
            <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-white">
              <Award className="h-5 w-5 text-amber-400" /> Training Milestones
            </h2>
            <div className="mt-4 space-y-2.5 text-xs">
              {(
                studentData?.achievements ?? [
                  {
                    code: 'FIRST_SESSION',
                    title: 'First Virtual Operation',
                    description: 'Complete your first bare-hand surgical simulation.',
                    earnedAt: sessions.length > 0 ? sessions[0].completedAt : null,
                  },
                  {
                    code: 'PRECISION_90',
                    title: 'Sub-Millimeter Focus',
                    description: 'Score 90% or above in any training module.',
                    earnedAt: sessions.find((s) => s.overallScore >= 90)?.completedAt ?? null,
                  },
                  {
                    code: 'BIMANUAL_PRO',
                    title: 'Bimanual Fulcrum Master',
                    description: 'Pass the Laparoscopic Peg Transfer drill.',
                    earnedAt:
                      sessions.find((s) => s.moduleId === 'lap-peg-transfer' && s.passed)
                        ?.completedAt ?? null,
                  },
                ]
              ).map((ach) => (
                <div
                  key={ach.code}
                  className={`rounded-xl border p-3.5 ${
                    ach.earnedAt
                      ? 'border-emerald-500/35 bg-emerald-500/10'
                      : 'border-slate-800 bg-slate-950/50 opacity-65'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">{ach.title}</span>
                    <span className="font-mono-tech text-[10px] text-emerald-300">
                      {ach.earnedAt ? 'EARNED' : 'LOCKED'}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-400">{ach.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Academic Cohort Leaderboard */}
        {leaderboard.length > 0 && (
          <div className="astra-glass mt-8 rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-white">
                <Trophy className="h-5 w-5 text-amber-400" /> Academic Training Leaderboard
              </h2>
              <span className="font-mono-tech text-[11px] text-slate-400">
                Top Verified Personal Bests (MySQL)
              </span>
            </div>
            <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {leaderboard.slice(0, 6).map((row) => (
                <div
                  key={row.userId}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono-tech flex h-7 w-7 items-center justify-center rounded-full border border-cyan-500/30 bg-cyan-500/10 font-bold text-cyan-300">
                      #{row.rank}
                    </span>
                    <div>
                      <p className="font-semibold text-white">{row.fullName}</p>
                      <p className="text-[10px] text-slate-400">{row.institution}</p>
                    </div>
                  </div>
                  <div className="text-right font-mono-tech">
                    <p className="font-bold text-emerald-300">{row.bestScore.toFixed(1)}%</p>
                    <p className="text-[10px] text-slate-500">{row.attempts} runs</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
