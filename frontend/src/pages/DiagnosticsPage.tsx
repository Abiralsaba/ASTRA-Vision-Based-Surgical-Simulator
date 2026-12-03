import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowLeft, Cpu, Sliders } from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  StabilizedScalarChannel,
  benchmarkFilterAlgorithms,
} from '@astra/vision-engine';

/**
 * Interactive Vision & Stabilization Filter Diagnostics Lab.
 * Allows students and CV researchers to compare One Euro, EMA, and Kalman filters
 * across configurable jitter amplitude, outlier spikes, and step trajectories.
 */
export function DiagnosticsPage() {
  const [jitterAmp, setJitterAmp] = useState(0.032);
  const [spikeIntensity, setSpikeIntensity] = useState(0.28);
  const [sampleRateHz, setSampleRateHz] = useState(60);

  const { waveform, benchmarks } = useMemo(() => {
    const dt = 1 / sampleRateHz;
    const total = 150;
    const truth: number[] = [];
    const noisy: number[] = [];

    for (let i = 0; i < total; i++) {
      // Smooth surgical reach trajectory with rest phase + rapid step + hold
      const base =
        i < 45
          ? 0.22
          : i < 75
            ? 0.22 + ((i - 45) / 30) * 0.56
            : i < 115
              ? 0.78
              : 0.78 - ((i - 115) / 35) * 0.38;
      const tremor =
        Math.sin(i * 1.9) * jitterAmp * 0.65 +
        Math.cos(i * 3.7) * jitterAmp * 0.35;
      // Inject an isolated 1-frame MediaPipe occlusion glitch at frame 92
      const outlier = i === 92 ? spikeIntensity : 0;
      truth.push(base);
      noisy.push(base + tremor + outlier);
    }

    const run = (algorithm: 'one_euro' | 'ema' | 'kalman') => {
      const ch = new StabilizedScalarChannel({
        algorithm,
        baseDeadband: 0.002,
        maxOutlierJump: 0.18,
        maxVelocity: 4.0,
      });
      return noisy.map((v) => ch.update(v, dt));
    };

    const oneEuro = run('one_euro');
    const ema = run('ema');
    const kalman = run('kalman');

    const chart = truth.map((gt, idx) => ({
      frame: idx,
      truth: Math.round(gt * 1000) / 1000,
      raw: Math.round(noisy[idx] * 1000) / 1000,
      oneEuro: Math.round(oneEuro[idx] * 1000) / 1000,
      ema: Math.round(ema[idx] * 1000) / 1000,
      kalman: Math.round(kalman[idx] * 1000) / 1000,
    }));

    return {
      waveform: chart,
      benchmarks: benchmarkFilterAlgorithms(noisy, truth, dt),
    };
  }, [jitterAmp, spikeIntensity, sampleRateHz]);

  return (
    <div className="min-h-screen bg-[#050811] pt-24 pb-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-cyan-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
        </Link>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-6">
          <div>
            <span className="inline-flex items-center gap-1.5 font-mono-tech text-xs uppercase tracking-widest text-cyan-400">
              <Cpu className="h-4 w-4" /> Computer Vision Signal Lab
            </span>
            <h1 className="font-display mt-2 text-3xl font-bold text-white sm:text-4xl">
              Motion Stabilization &amp; Filter Benchmark
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-400">
              Compare ASTRA&apos;s One Euro, Exponential Moving Average, and Constant-Velocity
              Kalman filters under simulated hand tremor and isolated landmark outlier spikes.
            </p>
          </div>
          <Link
            to="/calibration/basic-pick-place"
            className="rounded-full bg-cyan-500 px-5 py-2.5 text-xs font-semibold text-slate-950 hover:brightness-110"
          >
            Apply in Camera Calibration →
          </Link>
        </div>

        {/* Controls */}
        <div className="astra-glass mt-6 grid gap-6 rounded-2xl p-6 md:grid-cols-3">
          <div>
            <div className="flex justify-between text-xs">
              <span className="flex items-center gap-1.5 text-slate-300">
                <Sliders className="h-3.5 w-3.5 text-cyan-400" /> Hand Tremor Amplitude
              </span>
              <span className="font-mono-tech text-cyan-300">{(jitterAmp * 100).toFixed(1)}%</span>
            </div>
            <input
              type="range"
              min={0.005}
              max={0.08}
              step={0.005}
              value={jitterAmp}
              onChange={(e) => setJitterAmp(Number(e.target.value))}
              className="mt-2 w-full accent-cyan-400"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Frame-92 Outlier Glitch Spike</span>
              <span className="font-mono-tech text-amber-300">{(spikeIntensity * 100).toFixed(0)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={0.5}
              step={0.05}
              value={spikeIntensity}
              onChange={(e) => setSpikeIntensity(Number(e.target.value))}
              className="mt-2 w-full accent-amber-400"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Simulated Capture Rate</span>
              <span className="font-mono-tech text-emerald-300">{sampleRateHz} Hz</span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {[30, 60].map((hz) => (
                <button
                  key={hz}
                  type="button"
                  onClick={() => setSampleRateHz(hz)}
                  className={`rounded-lg border py-1.5 font-mono-tech text-xs ${
                    sampleRateHz === hz
                      ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                      : 'border-slate-800 bg-slate-950/60 text-slate-400'
                  }`}
                >
                  {hz} FPS
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Measured Benchmark Cards */}
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {benchmarks.map((b) => (
            <div
              key={b.algorithm}
              className={`astra-glass rounded-2xl p-5 ${
                b.algorithm === 'one_euro' ? 'border-cyan-400/50' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold uppercase text-white">
                  {b.algorithm.replace('_', ' ')}
                </h2>
                {b.algorithm === 'one_euro' && (
                  <span className="font-mono-tech rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-[10px] text-cyan-300">
                    DEFAULT
                  </span>
                )}
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 font-mono-tech text-xs">
                <div>
                  <span className="block text-[10px] text-slate-500">RMSE</span>
                  <span className="text-white">{b.rmse.toFixed(4)}</span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-500">Rest Jitter</span>
                  <span className="text-emerald-300">{b.stationaryJitterStd.toFixed(4)}</span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-500">Step Lag</span>
                  <span className="text-cyan-300">{b.stepLagSamples} fr</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Live Waveform Chart */}
        <div className="astra-glass mt-6 rounded-2xl p-6">
          <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-white">
            <Activity className="h-5 w-5 text-cyan-400" /> Trajectory Tracking &amp; Outlier Rejection
            Waveform
          </h2>
          <div className="mt-4 h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={waveform}>
                <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                <XAxis dataKey="frame" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis domain={[0, 1.3]} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1324',
                    border: '1px solid #1e293b',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Legend />
                <Line type="monotone" dataKey="raw" name="Raw Noisy Input" stroke="#475569" dot={false} strokeDasharray="3 3" />
                <Line type="monotone" dataKey="truth" name="Ground Truth" stroke="#F8FAFC" dot={false} strokeWidth={1.5} />
                <Line type="monotone" dataKey="oneEuro" name="One Euro Filter" stroke="#00E5FF" dot={false} strokeWidth={2.4} />
                <Line type="monotone" dataKey="ema" name="EMA Filter" stroke="#10B981" dot={false} strokeWidth={1.8} />
                <Line type="monotone" dataKey="kalman" name="Kalman Filter" stroke="#A78BFA" dot={false} strokeWidth={1.8} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
