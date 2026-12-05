import { useEffect, useRef } from 'react';
import { Activity, Heart } from 'lucide-react';

interface Props {
  bpm: number;
  perfusionPct: number;
  stabilized?: boolean;
  arrhythmiaFlash?: boolean;
  stageLabel?: string;
}

/**
 * Real-time synchronized clinical ECG Lead II + Arterial Blood Pressure + Coronary Perfusion HUD.
 * Renders a smooth sweeping 60 FPS oscilloscope trace matching the 3D beating heart rate.
 */
export function CardiacMonitorHUD({
  bpm,
  perfusionPct,
  stabilized = false,
  arrhythmiaFlash = false,
  stageLabel,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef(0);
  const pointsRef = useRef<number[]>(new Array(180).fill(0.5));

  useEffect(() => {
    let raf = 0;
    let last = performance.now();

    const sampleLeadII = (p: number, ectopy: boolean): number => {
      if (bpm <= 0) return 0.5; // Cardioplegia arrest flatline
      if (ectopy && p > 0.2 && p < 0.36) {
        return 0.5 - Math.sin(((p - 0.2) / 0.16) * Math.PI * 2) * 0.42;
      }
      // P-wave
      const pWave = Math.exp(-Math.pow((p - 0.14) / 0.032, 2)) * 0.09;
      // Q dip
      const qDip = -Math.exp(-Math.pow((p - 0.235) / 0.011, 2)) * 0.08;
      // R spike
      const rPeak = Math.exp(-Math.pow((p - 0.26) / 0.014, 2)) * 0.42;
      // S dip
      const sDip = -Math.exp(-Math.pow((p - 0.288) / 0.013, 2)) * 0.14;
      // T-wave (subtle ST elevation if perfusion < 50%)
      const stShift = perfusionPct < 50 && p > 0.3 && p < 0.46 ? 0.07 : 0;
      const tWave = Math.exp(-Math.pow((p - 0.45) / 0.048, 2)) * 0.15;
      return 0.58 - (pWave + qDip + rPeak + sDip + stShift + tWave);
    };

    const draw = () => {
      raf = requestAnimationFrame(draw);
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const freq = Math.max(0, bpm) / 60;
      phaseRef.current = (phaseRef.current + dt * freq) % 1;

      const yNorm = sampleLeadII(phaseRef.current, arrhythmiaFlash);
      const pts = pointsRef.current;
      pts.shift();
      pts.push(yNorm);

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Subtle millimeter ECG grid
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.08)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 20) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 16) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Trace
      ctx.strokeStyle = arrhythmiaFlash ? '#EF4444' : bpm <= 0 ? '#94A3B8' : '#10B981';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const px = (i / (pts.length - 1)) * w;
        const py = pts[i] * h;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Leading glowing phosphor dot
      const lastY = pts[pts.length - 1] * h;
      ctx.fillStyle = arrhythmiaFlash ? '#FCA5A5' : '#A7F3D0';
      ctx.beginPath();
      ctx.arc(w - 2, lastY, 3, 0, Math.PI * 2);
      ctx.fill();
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [bpm, perfusionPct, arrhythmiaFlash]);

  const sysBp = bpm <= 0 ? 0 : Math.round(98 + (perfusionPct / 100) * 24);
  const diaBp = bpm <= 0 ? 0 : Math.round(62 + (perfusionPct / 100) * 16);

  return (
    <div className="astra-glass w-72 rounded-2xl border border-emerald-500/25 p-3.5 text-xs">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] uppercase tracking-wider text-emerald-300">
          <Heart className="h-3.5 w-3.5 fill-emerald-400/30 text-emerald-400" />
          Cardiac Telemetry (Lead II)
        </span>
        <span
          className={`font-mono-tech text-xs font-bold ${
            arrhythmiaFlash ? 'text-rose-400' : 'text-emerald-300'
          }`}
        >
          {bpm > 0 ? `${bpm} BPM` : 'ARREST'}
        </span>
      </div>

      <canvas
        ref={canvasRef}
        width={260}
        height={64}
        className="mt-2 w-full rounded-lg border border-slate-800/90 bg-[#030710]"
      />

      <div className="mt-2.5 grid grid-cols-3 gap-2 font-mono-tech text-[10px]">
        <div className="rounded-lg bg-slate-950/80 px-2 py-1.5">
          <span className="block text-[9px] text-slate-500">ABP mmHg</span>
          <span className="text-cyan-300 font-semibold">
            {sysBp}/{diaBp}
          </span>
        </div>
        <div className="rounded-lg bg-slate-950/80 px-2 py-1.5">
          <span className="block text-[9px] text-slate-500">LAD FLOW</span>
          <span
            className={`font-semibold ${
              perfusionPct >= 80
                ? 'text-emerald-300'
                : perfusionPct >= 45
                  ? 'text-amber-300'
                  : 'text-rose-400'
            }`}
          >
            {Math.round(perfusionPct)}%
          </span>
        </div>
        <div className="rounded-lg bg-slate-950/80 px-2 py-1.5">
          <span className="block text-[9px] text-slate-500">FIELD</span>
          <span className={stabilized ? 'text-emerald-300 font-semibold' : 'text-amber-300'}>
            {stabilized ? 'STABLE' : 'BEATING'}
          </span>
        </div>
      </div>

      {stageLabel && (
        <div className="mt-2 flex items-center gap-1.5 rounded-lg border border-cyan-500/20 bg-cyan-500/5 px-2.5 py-1.5 text-[11px] text-cyan-200">
          <Activity className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
          <span className="truncate">{stageLabel}</span>
        </div>
      )}
    </div>
  );
}
