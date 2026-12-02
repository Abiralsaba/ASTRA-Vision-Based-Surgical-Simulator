import { useEffect, useState } from 'react';
import { Hand, Crosshair, RotateCw, ArrowRight } from 'lucide-react';

/**
 * Live animated visualization demonstrating how bare-hand gestures
 * translate deterministically into virtual surgical instrument kinematics.
 */
export function GestureVisualizer() {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setPhase((p) => (p + 1) % 360);
    }, 35);
    return () => window.clearInterval(id);
  }, []);

  const rad = (phase * Math.PI) / 180;
  const pinchWave = (Math.sin(rad * 1.5) + 1) * 0.5; // 0 = pinched, 1 = open
  const isGrabbing = pinchWave < 0.34;
  const moveX = Math.sin(rad) * 28;
  const moveY = Math.cos(rad * 0.8) * 14;
  const jawDeg = 4 + pinchWave * 24;
  const rollDeg = Math.sin(rad * 0.7) * 22;

  return (
    <div className="astra-glass relative overflow-hidden rounded-2xl p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono-tech text-[11px] uppercase tracking-widest text-cyan-400">
            Real-Time Kinematic Pipeline Demo
          </span>
          <h3 className="font-display text-lg font-semibold text-white">
            Bare-Hand Gesture → Surgical Instrument Translation
          </h3>
        </div>
        <span
          className={`font-mono-tech rounded-full px-3 py-1 text-xs font-medium ${
            isGrabbing
              ? 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
              : 'border border-cyan-400/30 bg-cyan-500/10 text-cyan-300'
          }`}
        >
          STATE: {isGrabbing ? 'HOLDING (OWNERSHIP LOCKED)' : 'HOVERING (RAYCAST READY)'}
        </span>
      </div>

      <div className="grid items-center gap-4 md:grid-cols-[1fr_auto_1fr]">
        {/* Left: Hand Skeleton Telemetry */}
        <div className="relative h-56 overflow-hidden rounded-xl border border-slate-800 bg-[#040812] p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-mono-tech text-cyan-300">
              <Hand className="h-3.5 w-3.5" /> 21-Landmark Hand Vector
            </span>
            <span className="font-mono-tech">Pinch: {pinchWave.toFixed(2)}</span>
          </div>

          <svg viewBox="0 0 240 160" className="mt-2 h-40 w-full">
            <g transform={`translate(${120 + moveX * 0.7}, ${92 + moveY * 0.6}) rotate(${rollDeg * 0.4})`}>
              {/* Palm frame */}
              <polygon
                points="0,34 -22,-6 -6,-14 10,-12 22,-4"
                fill="rgba(0,229,255,0.12)"
                stroke="#00E5FF"
                strokeWidth="1.5"
              />
              {/* Thumb tip */}
              <line
                x1="-18"
                y1="14"
                x2={-18 + (1 - pinchWave) * 14}
                y2={-22 - (1 - pinchWave) * 10}
                stroke="#14B8A6"
                strokeWidth="2.2"
              />
              {/* Index tip */}
              <line
                x1="-22"
                y1="-6"
                x2={-6 - (1 - pinchWave) * 2}
                y2={-44 + (1 - pinchWave) * 12}
                stroke="#00E5FF"
                strokeWidth="2.2"
              />
              {/* Other fingers */}
              <line x1="-6" y1="-14" x2="-4" y2="-48" stroke="#475569" strokeWidth="1.8" />
              <line x1="10" y1="-12" x2="14" y2="-44" stroke="#475569" strokeWidth="1.8" />
              <line x1="22" y1="-4" x2="28" y2="-32" stroke="#475569" strokeWidth="1.8" />

              {/* Pinch distance line */}
              <line
                x1={-18 + (1 - pinchWave) * 14}
                y1={-22 - (1 - pinchWave) * 10}
                x2={-6 - (1 - pinchWave) * 2}
                y2={-44 + (1 - pinchWave) * 12}
                stroke={isGrabbing ? '#10B981' : '#F59E0B'}
                strokeDasharray="3 2"
                strokeWidth="1.8"
              />
              {/* Key Landmarks */}
              <circle cx="0" cy="34" r="3.5" fill="#00E5FF" />
              <circle cx={-18 + (1 - pinchWave) * 14} cy={-22 - (1 - pinchWave) * 10} r="4" fill={isGrabbing ? '#10B981' : '#00E5FF'} />
              <circle cx={-6 - (1 - pinchWave) * 2} cy={-44 + (1 - pinchWave) * 12} r="4" fill={isGrabbing ? '#10B981' : '#00E5FF'} />
            </g>
          </svg>
        </div>

        {/* Center: Transform Arrow */}
        <div className="flex flex-col items-center justify-center gap-1.5 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-cyan-400/35 bg-cyan-500/10 text-cyan-300">
            <ArrowRight className="h-5 w-5" />
          </div>
          <span className="font-mono-tech text-[10px] text-slate-400">One Euro + IK</span>
        </div>

        {/* Right: Virtual Laparoscopic Forceps Response */}
        <div className="relative h-56 overflow-hidden rounded-xl border border-slate-800 bg-[#040812] p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-mono-tech text-emerald-300">
              <Crosshair className="h-3.5 w-3.5" /> Virtual Maryland Grasper
            </span>
            <span className="inline-flex items-center gap-1 font-mono-tech">
              <RotateCw className="h-3 w-3 text-cyan-400" /> {rollDeg.toFixed(0)}°
            </span>
          </div>

          <svg viewBox="0 0 240 160" className="mt-2 h-40 w-full">
            {/* Target peg & ring */}
            <circle
              cx="118"
              cy="88"
              r="18"
              fill="none"
              stroke={isGrabbing ? '#10B981' : 'rgba(0,229,255,0.35)'}
              strokeWidth="2"
              strokeDasharray="4 3"
            />
            {/* Transfer ring follows jaws when grabbing */}
            <circle
              cx={isGrabbing ? 118 + moveX * 0.55 : 118}
              cy={isGrabbing ? 88 + moveY * 0.5 : 88}
              r="9"
              fill="none"
              stroke="#00E5FF"
              strokeWidth="4"
            />

            {/* Articulated Instrument Shaft & Jaws */}
            <g transform={`translate(${118 + moveX * 0.55}, ${88 + moveY * 0.5})`}>
              {/* Shaft from right trocar */}
              <line x1="16" y1="-4" x2="115" y2="-48" stroke="#94A3B8" strokeWidth="6" strokeLinecap="round" />
              <line x1="16" y1="-4" x2="115" y2="-48" stroke="#E2E8F0" strokeWidth="2" strokeLinecap="round" />
              {/* Articulated Jaws */}
              <g transform="translate(16, -4) rotate(155)">
                <line
                  x1="0"
                  y1="0"
                  x2="26"
                  y2={-Math.sin((jawDeg * Math.PI) / 180) * 26}
                  stroke="#F8FAFC"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <line
                  x1="0"
                  y1="0"
                  x2="26"
                  y2={Math.sin((jawDeg * Math.PI) / 180) * 26}
                  stroke="#F8FAFC"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <circle cx="0" cy="0" r="4.5" fill="#00E5FF" />
              </g>
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
}
