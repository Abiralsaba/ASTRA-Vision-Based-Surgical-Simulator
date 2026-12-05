import type { FilterAlgorithm, Vec3 } from './types';

function alphaFromCutoff(cutoffHz: number, dt: number): number {
  const safeDt = Math.max(dt, 1e-4);
  const tau = 1 / (2 * Math.PI * Math.max(cutoffHz, 1e-3));
  return 1 / (1 + tau / safeDt);
}

/**
 * Adaptive One Euro Filter (Casiez et al., CHI 2012).
 * Minimizes jitter at low velocities while preserving low latency on fast surgical sweeps.
 */
export class OneEuroFilter {
  private readonly minCutoff: number;
  private readonly beta: number;
  private readonly dCutoff: number;
  private xPrev: number | null = null;
  private dxPrev = 0;

  constructor(minCutoff = 1.6, beta = 0.08, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
  }

  reset(): void {
    this.xPrev = null;
    this.dxPrev = 0;
  }

  filter(value: number, dt: number): number {
    if (!Number.isFinite(value)) return this.xPrev ?? 0;
    if (this.xPrev === null) {
      this.xPrev = value;
      this.dxPrev = 0;
      return value;
    }
    const safeDt = Math.max(dt, 1 / 240);
    const dx = (value - this.xPrev) / safeDt;
    const aD = alphaFromCutoff(this.dCutoff, safeDt);
    const dxHat = aD * dx + (1 - aD) * this.dxPrev;
    const cutoff = this.minCutoff + this.beta * Math.abs(dxHat);
    const a = alphaFromCutoff(cutoff, safeDt);
    const xHat = a * value + (1 - a) * this.xPrev;
    this.xPrev = xHat;
    this.dxPrev = dxHat;
    return xHat;
  }
}

/**
 * Time-step normalized Exponential Moving Average filter.
 */
export class ExponentialMovingAverageFilter {
  private readonly tauSeconds: number;
  private prev: number | null = null;

  constructor(tauSeconds = 0.055) {
    this.tauSeconds = Math.max(tauSeconds, 1e-4);
  }

  reset(): void {
    this.prev = null;
  }

  filter(value: number, dt: number): number {
    if (!Number.isFinite(value)) return this.prev ?? 0;
    if (this.prev === null) {
      this.prev = value;
      return value;
    }
    const safeDt = Math.min(Math.max(dt, 1 / 240), 0.1);
    const alpha = 1 - Math.exp(-safeDt / this.tauSeconds);
    this.prev = this.prev + alpha * (value - this.prev);
    return this.prev;
  }
}

/**
 * Lightweight 1D constant-velocity Kalman filter for noisy low-light camera landmarks.
 */
export class KalmanFilter1D {
  private x = 0;
  private v = 0;
  private p00 = 1;
  private p01 = 0;
  private p10 = 0;
  private p11 = 1;
  private initialized = false;
  private readonly processNoise: number;
  private readonly measurementNoise: number;

  constructor(processNoise = 0.02, measurementNoise = 0.004) {
    this.processNoise = processNoise;
    this.measurementNoise = measurementNoise;
  }

  reset(): void {
    this.initialized = false;
    this.x = 0;
    this.v = 0;
    this.p00 = 1;
    this.p01 = 0;
    this.p10 = 0;
    this.p11 = 1;
  }

  filter(measurement: number, dt: number): number {
    if (!Number.isFinite(measurement)) return this.x;
    if (!this.initialized) {
      this.x = measurement;
      this.v = 0;
      this.initialized = true;
      return measurement;
    }
    const safeDt = Math.min(Math.max(dt, 1 / 240), 0.1);

    // Predict
    const xPred = this.x + this.v * safeDt;
    const vPred = this.v;

    const q = this.processNoise;
    const p00 = this.p00 + safeDt * (this.p10 + this.p01) + safeDt * safeDt * this.p11 + q * safeDt * safeDt;
    const p01 = this.p01 + safeDt * this.p11 + q * safeDt;
    const p10 = this.p10 + safeDt * this.p11 + q * safeDt;
    const p11 = this.p11 + q;

    // Update
    const y = measurement - xPred;
    const s = p00 + this.measurementNoise;
    const k0 = p00 / s;
    const k1 = p10 / s;

    this.x = xPred + k0 * y;
    this.v = vPred + k1 * y;

    this.p00 = (1 - k0) * p00;
    this.p01 = (1 - k0) * p01;
    this.p10 = p10 - k1 * p00;
    this.p11 = p11 - k1 * p01;

    return this.x;
  }
}

export interface StabilizerConfig {
  algorithm: FilterAlgorithm;
  /** Base deadband threshold applied when stationary */
  baseDeadband: number;
  /** Maximum instantaneous jump accepted before outlier clamping */
  maxOutlierJump: number;
  /** Maximum output velocity (units / sec) */
  maxVelocity: number;
  oneEuro?: { minCutoff: number; beta: number; dCutoff: number };
  emaTau?: number;
  kalman?: { processNoise: number; measurementNoise: number };
}

interface ScalarFilter {
  filter(value: number, dt: number): number;
  reset(): void;
}

function createScalarFilter(cfg: StabilizerConfig): ScalarFilter {
  if (cfg.algorithm === 'ema') {
    return new ExponentialMovingAverageFilter(cfg.emaTau ?? 0.055);
  }
  if (cfg.algorithm === 'kalman') {
    return new KalmanFilter1D(cfg.kalman?.processNoise ?? 0.02, cfg.kalman?.measurementNoise ?? 0.004);
  }
  return new OneEuroFilter(
    cfg.oneEuro?.minCutoff ?? 1.6,
    cfg.oneEuro?.beta ?? 0.08,
    cfg.oneEuro?.dCutoff ?? 1.0
  );
}

/**
 * Combines selectable filtering (One Euro / EMA / Kalman) with:
 * - Outlier rejection (prevents single-frame MediaPipe teleport glitches)
 * - Dynamic velocity-scaled deadband (steady hold without micro-tremor)
 * - Velocity limiting (smooth, safe slew on occlusion reacquisition)
 */
export class StabilizedScalarChannel {
  private filterImpl: ScalarFilter;
  private readonly cfg: StabilizerConfig;
  private lastOutput: number | null = null;
  private lastRaw: number | null = null;
  private consecutiveOutliers = 0;

  constructor(cfg: StabilizerConfig) {
    this.cfg = cfg;
    this.filterImpl = createScalarFilter(cfg);
  }

  reset(initialValue?: number): void {
    this.filterImpl.reset();
    this.lastOutput = initialValue ?? null;
    this.lastRaw = initialValue ?? null;
    this.consecutiveOutliers = 0;
  }

  setAlgorithm(algorithm: FilterAlgorithm): void {
    if (this.cfg.algorithm === algorithm) return;
    this.cfg.algorithm = algorithm;
    const prev = this.lastOutput;
    this.filterImpl = createScalarFilter(this.cfg);
    if (prev !== null) {
      this.filterImpl.filter(prev, 1 / 60);
    }
  }

  update(rawValue: number, dt: number): number {
    if (!Number.isFinite(rawValue)) return this.lastOutput ?? 0;
    const safeDt = Math.min(Math.max(dt, 1 / 240), 0.1);

    // 1. Outlier rejection: reject isolated 1-2 frame spikes, accept genuine sustained jumps
    let accepted = rawValue;
    if (this.lastRaw !== null && Math.abs(rawValue - this.lastRaw) > this.cfg.maxOutlierJump) {
      this.consecutiveOutliers += 1;
      if (this.consecutiveOutliers < 3) {
        accepted = this.lastRaw + Math.sign(rawValue - this.lastRaw) * this.cfg.maxOutlierJump * 0.25;
      } else {
        this.consecutiveOutliers = 0;
      }
    } else {
      this.consecutiveOutliers = 0;
    }
    this.lastRaw = accepted;

    // 2. Primary temporal filter
    const filtered = this.filterImpl.filter(accepted, safeDt);
    if (this.lastOutput === null) {
      this.lastOutput = filtered;
      return filtered;
    }

    // 3. Dynamic deadband: shrinks as hand speed rises so fine motion isn't sticky
    const delta = filtered - this.lastOutput;
    const speed = Math.abs(delta) / safeDt;
    const dynamicDeadband = this.cfg.baseDeadband / (1 + speed * 4.0);
    if (Math.abs(delta) <= dynamicDeadband) {
      return this.lastOutput;
    }

    const effectiveDelta = Math.sign(delta) * (Math.abs(delta) - dynamicDeadband);

    // 4. Velocity slew limiter
    const maxStep = this.cfg.maxVelocity * safeDt;
    const clampedDelta = Math.sign(effectiveDelta) * Math.min(Math.abs(effectiveDelta), maxStep);
    this.lastOutput = this.lastOutput + clampedDelta;
    return this.lastOutput;
  }
}

export class StabilizedVec3Channel {
  private readonly x: StabilizedScalarChannel;
  private readonly y: StabilizedScalarChannel;
  private readonly z: StabilizedScalarChannel;

  constructor(cfg: StabilizerConfig) {
    this.x = new StabilizedScalarChannel({ ...cfg });
    this.y = new StabilizedScalarChannel({ ...cfg });
    this.z = new StabilizedScalarChannel({ ...cfg });
  }

  reset(initial?: Vec3): void {
    this.x.reset(initial?.x);
    this.y.reset(initial?.y);
    this.z.reset(initial?.z);
  }

  setAlgorithm(algorithm: FilterAlgorithm): void {
    this.x.setAlgorithm(algorithm);
    this.y.setAlgorithm(algorithm);
    this.z.setAlgorithm(algorithm);
  }

  update(v: Vec3, dt: number): Vec3 {
    return {
      x: this.x.update(v.x, dt),
      y: this.y.update(v.y, dt),
      z: this.z.update(v.z, dt),
    };
  }
}

export interface FilterBenchmarkResult {
  algorithm: FilterAlgorithm;
  rmse: number;
  stationaryJitterStd: number;
  stepLagSamples: number;
}

/**
 * Deterministic comparison helper for EMA vs One Euro vs Kalman filters.
 */
export function benchmarkFilterAlgorithms(
  noisySamples: number[],
  groundTruth: number[],
  dt = 1 / 60
): FilterBenchmarkResult[] {
  const algos: FilterAlgorithm[] = ['one_euro', 'ema', 'kalman'];
  return algos.map((algorithm) => {
    const channel = new StabilizedScalarChannel({
      algorithm,
      baseDeadband: 0.001,
      maxOutlierJump: 0.25,
      maxVelocity: 5.0,
    });
    const out = noisySamples.map((v) => channel.update(v, dt));
    const n = Math.min(out.length, groundTruth.length);
    let sqErr = 0;
    for (let i = 0; i < n; i++) {
      const e = out[i] - groundTruth[i];
      sqErr += e * e;
    }
    const rmse = Math.sqrt(sqErr / Math.max(n, 1));

    // Estimate stationary jitter on first quarter of signal
    const q = Math.max(5, Math.floor(n / 4));
    const slice = out.slice(5, Math.max(6, q));
    const mean = slice.reduce((a, b) => a + b, 0) / Math.max(slice.length, 1);
    const variance =
      slice.reduce((acc, val) => acc + (val - mean) * (val - mean), 0) / Math.max(slice.length, 1);

    // Cross-correlation lag around midpoint step
    let bestLag = 0;
    let bestErr = Infinity;
    for (let lag = 0; lag <= 8; lag++) {
      let err = 0;
      let count = 0;
      for (let i = lag; i < n; i++) {
        const diff = out[i] - groundTruth[i - lag];
        err += diff * diff;
        count += 1;
      }
      const avg = err / Math.max(count, 1);
      if (avg < bestErr) {
        bestErr = avg;
        bestLag = lag;
      }
    }

    return {
      algorithm,
      rmse,
      stationaryJitterStd: Math.sqrt(variance),
      stepLagSamples: bestLag,
    };
  });
}
