import { create } from 'zustand';
import {
  createDefaultCalibrationProfile,
  type CalibrationProfile,
} from '@astra/vision-engine';
import type { AssessmentReport, TrainingMode } from '@astra/simulation-engine';
import { astraApi, type AuthUser, type StoredSessionSummary } from '../services/api';

const STORAGE_TOKEN = 'astra_auth_token_v1';
const STORAGE_CAL = 'astra_calibration_v1';
const STORAGE_LOCAL_SESSIONS = 'astra_local_sessions_v1';

function loadCalibration(): { profile: CalibrationProfile; calibrated: boolean } {
  try {
    const raw = localStorage.getItem(STORAGE_CAL);
    if (raw) {
      const parsed = JSON.parse(raw) as CalibrationProfile;
      if (parsed && parsed.hands?.left && parsed.hands?.right) {
        return { profile: parsed, calibrated: true };
      }
    }
  } catch {
    // ignore corrupted storage
  }
  return { profile: createDefaultCalibrationProfile(), calibrated: false };
}

function loadLocalSessions(): StoredSessionSummary[] {
  try {
    const raw = localStorage.getItem(STORAGE_LOCAL_SESSIONS);
    if (raw) return JSON.parse(raw) as StoredSessionSummary[];
  } catch {
    // ignore
  }
  return [];
}

interface AstraState {
  token: string | null;
  user: AuthUser | null;
  authLoading: boolean;
  calibration: CalibrationProfile;
  isCalibrated: boolean;
  selectedMode: TrainingMode;
  reducedMotion: boolean;
  localSessions: StoredSessionSummary[];
  lastReport: AssessmentReport | null;

  hydrateAuth: () => Promise<void>;
  setAuth: (token: string, user: AuthUser) => void;
  logout: () => void;
  setCalibration: (profile: CalibrationProfile) => void;
  setSelectedMode: (mode: TrainingMode) => void;
  toggleReducedMotion: () => void;
  recordCompletedReport: (report: AssessmentReport) => Promise<string>;
  getReportById: (id: string) => AssessmentReport | null;
}

const initialCal = loadCalibration();

export const useAstraStore = create<AstraState>((set, get) => ({
  token: localStorage.getItem(STORAGE_TOKEN),
  user: null,
  authLoading: false,
  calibration: initialCal.profile,
  isCalibrated: initialCal.calibrated,
  selectedMode: 'guided',
  reducedMotion: false,
  localSessions: loadLocalSessions(),
  lastReport: null,

  hydrateAuth: async () => {
    const token = get().token;
    if (!token) return;
    set({ authLoading: true });
    try {
      const { user } = await astraApi.me(token);
      set({ user, authLoading: false });
      astraApi
        .getCalibration(token)
        .then((res) => {
          if (res.calibration) {
            localStorage.setItem(STORAGE_CAL, JSON.stringify(res.calibration));
            set({ calibration: res.calibration, isCalibrated: true });
          }
        })
        .catch(() => {});
    } catch {
      localStorage.removeItem(STORAGE_TOKEN);
      set({ token: null, user: null, authLoading: false });
    }
  },

  setAuth: (token, user) => {
    localStorage.setItem(STORAGE_TOKEN, token);
    set({ token, user });
  },

  logout: () => {
    localStorage.removeItem(STORAGE_TOKEN);
    set({ token: null, user: null });
  },

  setCalibration: (profile) => {
    localStorage.setItem(STORAGE_CAL, JSON.stringify(profile));
    set({ calibration: profile, isCalibrated: true });
    const token = get().token;
    if (token) {
      void astraApi.saveCalibration(profile, token).catch(() => {});
    }
  },

  setSelectedMode: (selectedMode) => set({ selectedMode }),

  toggleReducedMotion: () => {
    const next = !get().reducedMotion;
    document.documentElement.classList.toggle('reduced-motion', next);
    set({ reducedMotion: next });
  },

  recordCompletedReport: async (report) => {
    const localId = `local-${Date.now()}`;
    const summary: StoredSessionSummary = {
      id: localId,
      moduleId: report.moduleId,
      mode: report.mode,
      overallScore: report.overallScore,
      grade: report.grade,
      passed: report.passed,
      completionTimeMs: report.metrics.completionTimeMs,
      targetAccuracyPct: report.metrics.targetAccuracyPct,
      handStabilityPct: report.metrics.handStabilityPct,
      completedAt: new Date().toISOString(),
      report,
    };

    const updated = [summary, ...get().localSessions].slice(0, 30);
    try {
      localStorage.setItem(STORAGE_LOCAL_SESSIONS, JSON.stringify(updated));
    } catch {
      // ignore storage quota errors
    }
    set({ localSessions: updated, lastReport: report });

    const token = get().token;
    if (token) {
      try {
        const res = await astraApi.saveSession(report, token);
        const synced = updated.map((s) => (s.id === localId ? { ...s, id: String(res.sessionId) } : s));
        localStorage.setItem(STORAGE_LOCAL_SESSIONS, JSON.stringify(synced));
        set({ localSessions: synced });
        return String(res.sessionId);
      } catch {
        // Keep local result cleanly if backend is offline
      }
    }
    return localId;
  },

  getReportById: (id) => {
    const state = get();
    const found = state.localSessions.find((s) => String(s.id) === String(id));
    if (found?.report) return found.report;
    if (id === 'latest' && state.lastReport) return state.lastReport;
    return state.lastReport;
  },
}));
