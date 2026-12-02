import type { Vec3 } from '@astra/vision-engine';
import type { AssessmentWeights, TrainingMode } from './catalog';

export type SessionEventType =
  | 'session_start'
  | 'grab'
  | 'release'
  | 'handoff'
  | 'placement_success'
  | 'placement_error'
  | 'drop'
  | 'collision'
  | 'unintended_contact'
  | 'strain_warning'
  | 'gesture_error'
  | 'tracking_lost'
  | 'tracking_recovered'
  | 'objective_complete'
  | 'session_finish';

export interface SessionEventRecord {
  timestampMs: number;
  type: SessionEventType;
  severity: 'info' | 'warning' | 'error' | 'success';
  hand?: 'left' | 'right';
  targetId?: string;
  message: string;
  data?: Record<string, number | string | boolean>;
}

export interface ReplayKeyframe {
  tMs: number;
  leftPos: Vec3;
  rightPos: Vec3;
  leftJaw: number;
  rightJaw: number;
  leftState: string;
  rightState: string;
  activeObjective: number;
}

export interface PerformanceMetricsSnapshot {
  completionTimeMs: number;
  targetAccuracyPct: number;
  instrumentCollisions: number;
  unintendedContacts: number;
  droppedObjects: number;
  meanPathDeviationMm: number;
  maxPathDeviationMm: number;
  movementSmoothnessPct: number;
  handStabilityPct: number;
  gestureErrors: number;
  economyOfMotionPct: number;
  taskCompletionRatePct: number;
  totalPathLengthM: number;
  optimalPathLengthM: number;
}

export interface SubScoreBreakdown {
  accuracy: number;
  timeEfficiency: number;
  stability: number;
  safety: number;
  completion: number;
}

export interface AssessmentReport {
  moduleId: string;
  mode: TrainingMode;
  overallScore: number;
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
  passed: boolean;
  subScores: SubScoreBreakdown;
  weights: AssessmentWeights;
  metrics: PerformanceMetricsSnapshot;
  events: SessionEventRecord[];
  replay: ReplayKeyframe[];
  feedback: string[];
  disclaimer: string;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * Deterministic, transparent performance telemetry & assessment recorder.
 * Strictly computes scores from recorded physical/kinematic measurements with zero fabricated data.
 */
export class SessionAssessmentRecorder {
  private readonly moduleId: string;
  private readonly mode: TrainingMode;
  private readonly weights: AssessmentWeights;
  private readonly targetTimeSeconds: number;
  private readonly optimalPathLengthM: number;

  private startedAtMs = 0;
  private activeElapsedMs = 0;
  private paused = false;

  private events: SessionEventRecord[] = [];
  private replay: ReplayKeyframe[] = [];
  private lastReplayMs = -1000;

  private pathLengthM = 0;
  private prevTipLeft: Vec3 | null = null;
  private prevTipRight: Vec3 | null = null;
  private prevSpeedLeft = 0;
  private prevSpeedRight = 0;
  private jerkSum = 0;
  private jerkCount = 0;

  private accuracySamples: number[] = [];
  private pathDeviationSamplesMm: number[] = [];
  private stabilitySamples: number[] = [];

  private collisions = 0;
  private unintendedContacts = 0;
  private droppedObjects = 0;
  private gestureErrors = 0;
  private completedObjectives = 0;
  private totalObjectives = 1;

  constructor(params: {
    moduleId: string;
    mode: TrainingMode;
    weights: AssessmentWeights;
    targetTimeSeconds: number;
    totalObjectives: number;
    optimalPathLengthM?: number;
  }) {
    this.moduleId = params.moduleId;
    this.mode = params.mode;
    this.weights = { ...params.weights };
    this.targetTimeSeconds = Math.max(10, params.targetTimeSeconds);
    this.totalObjectives = Math.max(1, params.totalObjectives);
    this.optimalPathLengthM = Math.max(0.25, params.optimalPathLengthM ?? 1.4);
  }

  start(nowMs: number): void {
    this.startedAtMs = nowMs;
    this.activeElapsedMs = 0;
    this.paused = false;
    this.recordEvent(nowMs, 'session_start', 'info', `Started ${this.moduleId} (${this.mode} mode)`);
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.prevTipLeft = null;
      this.prevTipRight = null;
    }
  }

  recordEvent(
    nowMs: number,
    type: SessionEventType,
    severity: SessionEventRecord['severity'],
    message: string,
    extra?: { hand?: 'left' | 'right'; targetId?: string; data?: Record<string, number | string | boolean> }
  ): void {
    if (this.events.length >= 2048) return;
    this.events.push({
      timestampMs: Math.max(0, Math.round(nowMs - this.startedAtMs)),
      type,
      severity,
      message,
      ...extra,
    });

    if (type === 'collision') this.collisions += 1;
    if (type === 'unintended_contact' || type === 'strain_warning') this.unintendedContacts += 1;
    if (type === 'drop') this.droppedObjects += 1;
    if (type === 'gesture_error') this.gestureErrors += 1;
  }

  recordAccuracySample(accuracyPct: number): void {
    this.accuracySamples.push(clamp(accuracyPct, 0, 100));
  }

  recordPathDeviationMm(deviationMm: number): void {
    if (Number.isFinite(deviationMm) && deviationMm >= 0) {
      this.pathDeviationSamplesMm.push(deviationMm);
    }
  }

  setCompletedObjectives(count: number, total?: number): void {
    this.completedObjectives = Math.max(0, count);
    if (total !== undefined && total > 0) this.totalObjectives = total;
  }

  /**
   * Samples instrument motion kinematics and captures 10 Hz replay keyframes.
   */
  sampleFrame(params: {
    nowMs: number;
    dtSeconds: number;
    leftPos: Vec3;
    rightPos: Vec3;
    leftJaw: number;
    rightJaw: number;
    leftState: string;
    rightState: string;
    leftTracked: boolean;
    rightTracked: boolean;
  }): void {
    if (this.paused) return;
    const dt = Math.min(Math.max(params.dtSeconds, 1 / 240), 0.1);
    this.activeElapsedMs += dt * 1000;

    // Accumulate path length using 0.5 mm noise-floor threshold & dimensionless acceleration changes
    const sampleHand = (
      tracked: boolean,
      pos: Vec3,
      prev: Vec3 | null,
      prevSpeed: number
    ): { nextPrev: Vec3 | null; nextSpeed: number } => {
      if (!tracked) return { nextPrev: null, nextSpeed: 0 };
      if (!prev) return { nextPrev: { ...pos }, nextSpeed: 0 };
      const d = Math.hypot(pos.x - prev.x, pos.y - prev.y, pos.z - prev.z);
      if (d >= 0.0005) {
        this.pathLengthM += d;
      }
      const speed = d / dt;
      const accelChange = Math.abs(speed - prevSpeed) / dt;
      this.jerkSum += Math.min(accelChange, 40);
      this.jerkCount += 1;
      const frameStability = clamp(100 - Math.min(accelChange * 2.2, 65), 20, 100);
      this.stabilitySamples.push(frameStability);
      return { nextPrev: { ...pos }, nextSpeed: speed };
    };

    const lRes = sampleHand(params.leftTracked, params.leftPos, this.prevTipLeft, this.prevSpeedLeft);
    this.prevTipLeft = lRes.nextPrev;
    this.prevSpeedLeft = lRes.nextSpeed;

    const rRes = sampleHand(params.rightTracked, params.rightPos, this.prevTipRight, this.prevSpeedRight);
    this.prevTipRight = rRes.nextPrev;
    this.prevSpeedRight = rRes.nextSpeed;

    // 10 Hz bounded replay buffer (max 1200 frames = 2 min continuous replay)
    if (params.nowMs - this.lastReplayMs >= 100 && this.replay.length < 1200) {
      this.lastReplayMs = params.nowMs;
      this.replay.push({
        tMs: Math.round(this.activeElapsedMs),
        leftPos: { ...params.leftPos },
        rightPos: { ...params.rightPos },
        leftJaw: Math.round(params.leftJaw * 100) / 100,
        rightJaw: Math.round(params.rightJaw * 100) / 100,
        leftState: params.leftState,
        rightState: params.rightState,
        activeObjective: this.completedObjectives,
      });
    }
  }

  getLiveMetrics(): PerformanceMetricsSnapshot {
    const taskCompletionRatePct = clamp((this.completedObjectives / this.totalObjectives) * 100, 0, 100);

    const meanPathDeviationMm =
      this.pathDeviationSamplesMm.length > 0
        ? this.pathDeviationSamplesMm.reduce((a, b) => a + b, 0) / this.pathDeviationSamplesMm.length
        : 0;

    const maxPathDeviationMm =
      this.pathDeviationSamplesMm.length > 0 ? Math.max(...this.pathDeviationSamplesMm) : 0;

    const targetAccuracyPct =
      this.accuracySamples.length > 0
        ? this.accuracySamples.reduce((a, b) => a + b, 0) / this.accuracySamples.length
        : this.pathDeviationSamplesMm.length > 0
          ? clamp(100 - meanPathDeviationMm * 9.5, 0, 100)
          : taskCompletionRatePct;

    const meanAccelMag = this.jerkCount > 0 ? this.jerkSum / this.jerkCount : 0;
    const movementSmoothnessPct =
      this.jerkCount > 0 ? clamp(100 - meanAccelMag * 3.8, 15, 100) : 100;

    const handStabilityPct =
      this.stabilitySamples.length > 0
        ? this.stabilitySamples.reduce((a, b) => a + b, 0) / this.stabilitySamples.length
        : 100;

    const economyOfMotionPct =
      this.pathLengthM > 0.05
        ? clamp((this.optimalPathLengthM / Math.max(this.pathLengthM, this.optimalPathLengthM)) * 100, 10, 100)
        : taskCompletionRatePct > 0
          ? 100
          : 0;

    return {
      completionTimeMs: Math.round(this.activeElapsedMs),
      targetAccuracyPct: Math.round(targetAccuracyPct * 10) / 10,
      instrumentCollisions: this.collisions,
      unintendedContacts: this.unintendedContacts,
      droppedObjects: this.droppedObjects,
      meanPathDeviationMm: Math.round(meanPathDeviationMm * 100) / 100,
      maxPathDeviationMm: Math.round(maxPathDeviationMm * 100) / 100,
      movementSmoothnessPct: Math.round(movementSmoothnessPct * 10) / 10,
      handStabilityPct: Math.round(handStabilityPct * 10) / 10,
      gestureErrors: this.gestureErrors,
      economyOfMotionPct: Math.round(economyOfMotionPct * 10) / 10,
      taskCompletionRatePct: Math.round(taskCompletionRatePct * 10) / 10,
      totalPathLengthM: Math.round(this.pathLengthM * 1000) / 1000,
      optimalPathLengthM: this.optimalPathLengthM,
    };
  }

  finalize(nowMs: number): AssessmentReport {
    this.recordEvent(nowMs, 'session_finish', 'info', 'Simulation session completed');
    const metrics = this.getLiveMetrics();
    return evaluateAssessmentReport({
      moduleId: this.moduleId,
      mode: this.mode,
      weights: this.weights,
      targetTimeSeconds: this.targetTimeSeconds,
      metrics,
      events: [...this.events],
      replay: [...this.replay],
    });
  }
}

export function evaluateAssessmentReport(params: {
  moduleId: string;
  mode: TrainingMode;
  weights: AssessmentWeights;
  targetTimeSeconds: number;
  metrics: PerformanceMetricsSnapshot;
  events: SessionEventRecord[];
  replay: ReplayKeyframe[];
}): AssessmentReport {
  const { metrics, weights, targetTimeSeconds, mode } = params;

  const weightSum =
    weights.accuracy + weights.timeEfficiency + weights.stability + weights.safety + weights.completion;
  const norm = weightSum > 0 ? weightSum : 1;

  const elapsedSec = Math.max(1, metrics.completionTimeMs / 1000);
  const timeEfficiency =
    metrics.taskCompletionRatePct <= 0
      ? 0
      : elapsedSec <= targetTimeSeconds
        ? 100
        : clamp(100 - ((elapsedSec - targetTimeSeconds) / targetTimeSeconds) * 55, 15, 100);

  // Mode penalty scaling: Examination mode applies stricter error deductions than Practice
  const penaltyScale = mode === 'examination' ? 1.25 : mode === 'guided' ? 0.85 : 0.7;
  const safetyDeductions =
    (metrics.unintendedContacts * 14 +
      metrics.instrumentCollisions * 7 +
      metrics.droppedObjects * 10 +
      metrics.gestureErrors * 4) *
    penaltyScale;
  const safety = clamp(100 - safetyDeductions, 0, 100);

  const stability = clamp(
    0.55 * metrics.movementSmoothnessPct + 0.45 * metrics.handStabilityPct,
    0,
    100
  );

  const subScores: SubScoreBreakdown = {
    accuracy: Math.round(clamp(metrics.targetAccuracyPct, 0, 100) * 10) / 10,
    timeEfficiency: Math.round(timeEfficiency * 10) / 10,
    stability: Math.round(stability * 10) / 10,
    safety: Math.round(safety * 10) / 10,
    completion: Math.round(clamp(metrics.taskCompletionRatePct, 0, 100) * 10) / 10,
  };

  const overallRaw =
    (subScores.accuracy * weights.accuracy +
      subScores.timeEfficiency * weights.timeEfficiency +
      subScores.stability * weights.stability +
      subScores.safety * weights.safety +
      subScores.completion * weights.completion) /
    norm;

  const overallScore = Math.round(clamp(overallRaw, 0, 100) * 10) / 10;

  let grade: AssessmentReport['grade'] = 'D';
  if (overallScore >= 92 && metrics.taskCompletionRatePct >= 95) grade = 'S';
  else if (overallScore >= 82) grade = 'A';
  else if (overallScore >= 70) grade = 'B';
  else if (overallScore >= 55) grade = 'C';

  const passed = overallScore >= 70 && metrics.taskCompletionRatePct >= 75;

  // Deterministic feedback grounded strictly in measured metrics
  const feedback: string[] = [];
  if (metrics.taskCompletionRatePct < 100) {
    feedback.push(
      `Task completion reached ${metrics.taskCompletionRatePct}% — prioritize finishing all assigned objectives before optimizing speed.`
    );
  }
  if (metrics.unintendedContacts > 0) {
    feedback.push(
      `Recorded ${metrics.unintendedContacts} unintended boundary/tissue contact(s); slow instrument approach near restricted zones.`
    );
  }
  if (metrics.droppedObjects > 0) {
    feedback.push(
      `Recorded ${metrics.droppedObjects} dropped object(s); verify firm thumb-index pinch closure before lifting or handing off.`
    );
  }
  if (metrics.meanPathDeviationMm > 3.5) {
    feedback.push(
      `Mean lateral path deviation was ${metrics.meanPathDeviationMm} mm (max ${metrics.maxPathDeviationMm} mm); reduce movement speed through curved segments.`
    );
  }
  if (metrics.economyOfMotionPct < 65 && metrics.taskCompletionRatePct > 0) {
    feedback.push(
      `Economy of motion measured ${metrics.economyOfMotionPct}% (${metrics.totalPathLengthM} m vs ${metrics.optimalPathLengthM} m optimal); use direct trajectories between targets.`
    );
  }
  if (metrics.movementSmoothnessPct < 75) {
    feedback.push(
      `Movement smoothness measured ${metrics.movementSmoothnessPct}%; rest forearms comfortably and try adjusting One Euro sensitivity in Calibration.`
    );
  }
  if (feedback.length === 0) {
    feedback.push(
      `Consistent execution across measured metrics (${subScores.accuracy}% accuracy, ${subScores.stability}% stability, ${metrics.completionTimeMs / 1000}s active time).`
    );
  }

  return {
    moduleId: params.moduleId,
    mode,
    overallScore,
    grade,
    passed,
    subScores,
    weights,
    metrics,
    events: params.events,
    replay: params.replay,
    feedback,
    disclaimer:
      'Educational telemetry score derived deterministically from recorded virtual session metrics. Not a clinical competency certification.',
  };
}
