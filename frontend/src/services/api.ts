import type { CalibrationProfile } from '@astra/vision-engine';
import type { AssessmentReport, AssessmentWeights, TrainingMode } from '@astra/simulation-engine';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  role: 'student' | 'instructor' | 'admin';
  institution?: string | null;
  specialization?: string | null;
}

export interface StoredSessionSummary {
  id: string | number;
  moduleId: string;
  mode: TrainingMode;
  overallScore: number;
  grade: string;
  passed: boolean;
  completionTimeMs: number;
  targetAccuracyPct: number;
  handStabilityPct: number;
  completedAt: string;
  report?: AssessmentReport;
}

export interface StudentDashboardPayload {
  user: AuthUser;
  stats: {
    completedSessions: number;
    uniqueModulesCompleted: number;
    totalPlayableModules: number;
    averageScore: number;
    totalTrainingMinutes: number;
    currentStreak: number;
  };
  progressByModule: Array<{
    moduleId: string;
    attempts: number;
    bestScore: number;
    averageScore: number;
    completed: boolean;
    lastAttemptAt: string;
  }>;
  recentSessions: StoredSessionSummary[];
  achievements: Array<{
    code: string;
    title: string;
    description: string;
    earnedAt: string | null;
  }>;
  assignments: Array<{
    id: number;
    moduleId: string;
    instructorName: string;
    dueDate: string | null;
    targetScore: number;
    status: string;
    notes: string | null;
  }>;
}

export interface InstructorDashboardPayload {
  students: Array<{
    id: number;
    fullName: string;
    email: string;
    institution: string | null;
    sessionsCount: number;
    averageScore: number;
    bestScore: number;
    completedModules: number;
    lastActiveAt: string | null;
  }>;
  recentSessions: Array<StoredSessionSummary & { studentName: string; studentEmail: string }>;
  assignments: Array<{
    id: number;
    studentId: number;
    studentName: string;
    moduleId: string;
    targetScore: number;
    dueDate: string | null;
    status: string;
    notes: string | null;
  }>;
  criteria: Array<{
    moduleId: string;
    weights: AssessmentWeights;
    passingScore: number;
  }>;
}

async function request<T>(path: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
    throw new Error(body.error || body.message || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export interface LeaderboardEntry {
  rank: number;
  userId: number;
  fullName: string;
  institution: string;
  moduleId?: string;
  modulesPassed?: number;
  bestScore: number;
  averageScore?: number;
  attempts: number;
}

export const astraApi = {
  health: () => request<{ status: string; database: string; timestamp: string }>('/health'),

  login: (email: string, password: string) =>
    request<{ token: string; user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (payload: {
    email: string;
    password: string;
    fullName: string;
    role: 'student' | 'instructor';
    institution?: string;
  }) =>
    request<{ token: string; user: AuthUser }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: (token: string) => request<{ user: AuthUser }>('/auth/me', {}, token),

  saveSession: (report: AssessmentReport, token: string) =>
    request<{ sessionId: number; saved: boolean }>(
      '/sessions',
      {
        method: 'POST',
        body: JSON.stringify(report),
      },
      token
    ),

  getSessionById: (id: string, token: string) =>
    request<{ session: StoredSessionSummary & { report: AssessmentReport } }>(`/sessions/${id}`, {}, token),

  getStudentDashboard: (token: string) =>
    request<StudentDashboardPayload>('/dashboard/student', {}, token),

  getInstructorDashboard: (token: string) =>
    request<InstructorDashboardPayload>('/dashboard/instructor', {}, token),

  createAssignment: (
    payload: { studentId: number; moduleId: string; targetScore: number; dueDate?: string; notes?: string },
    token: string
  ) =>
    request<{ id: number }>(
      '/dashboard/instructor/assignments',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    ),

  updateAssessmentCriteria: (
    moduleId: string,
    payload: { weights: AssessmentWeights; passingScore: number },
    token: string
  ) =>
    request<{ updated: boolean }>(
      `/dashboard/instructor/criteria/${moduleId}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token
    ),

  getLeaderboard: (moduleId?: string) =>
    request<{ moduleId: string; entries: LeaderboardEntry[] }>(
      moduleId ? `/leaderboard?moduleId=${encodeURIComponent(moduleId)}` : '/leaderboard'
    ),

  getCalibration: (token: string) =>
    request<{ calibration: CalibrationProfile | null }>('/profile/calibration', {}, token),

  saveCalibration: (profile: CalibrationProfile, token: string) =>
    request<{ saved: boolean }>(
      '/profile/calibration',
      { method: 'PUT', body: JSON.stringify(profile) },
      token
    ),

  exportInstructorCsv: async (token: string): Promise<string> => {
    const res = await fetch(`${API_BASE}/dashboard/instructor/export.csv`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error('Unable to export cohort CSV report');
    return res.text();
  },
};
