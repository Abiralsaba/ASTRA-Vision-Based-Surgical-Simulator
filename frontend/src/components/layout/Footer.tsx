import { Link } from 'react-router-dom';
import { ShieldAlert, Cpu, Lock } from 'lucide-react';

export function Footer() {
  return (
    <footer id="about" className="border-t border-slate-800/80 bg-[#04070f] pt-14 pb-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <span className="font-display text-xl font-bold tracking-[0.14em] text-white">ASTRA</span>
              <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
                Vision-Based Surgical Simulator
              </span>
            </div>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-400">
              The Future of Surgical Training. An independent, browser-native surgical education and
              research platform pairing local real-time hand tracking with interactive 3D anatomy and
              deterministic psychomotor telemetry.
            </p>
            <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900/60 px-3 py-1">
                <Lock className="h-3.5 w-3.5 text-emerald-400" />
                100% Local Webcam Inference
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900/60 px-3 py-1">
                <Cpu className="h-3.5 w-3.5 text-cyan-400" />
                WebGL2 + WASM + Rapier + XPBD
              </span>
            </div>
          </div>

          <div>
            <h4 className="font-display text-xs font-semibold uppercase tracking-widest text-slate-300">
              Platform
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-400">
              <li>
                <Link to="/library" className="transition hover:text-cyan-300">
                  Simulation Library
                </Link>
              </li>
              <li>
                <Link to="/briefing/cardio-anatomy-lab" className="transition hover:text-cyan-300">
                  Anatomy Interaction Lab
                </Link>
              </li>
              <li>
                <Link to="/briefing/lap-peg-transfer" className="transition hover:text-cyan-300">
                  Laparoscopic Peg Transfer
                </Link>
              </li>
              <li>
                <Link to="/dashboard" className="transition hover:text-cyan-300">
                  Student & Instructor Portal
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-display text-xs font-semibold uppercase tracking-widest text-slate-300">
              Educational Notice
            </h4>
            <div className="mt-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs leading-relaxed text-slate-300">
              <ShieldAlert className="mb-1.5 h-4 w-4 text-amber-400" />
              ASTRA is an educational training and research platform that supplements—rather than
              replaces—supervised medical training. It is not a clinically validated medical device or
              certification system.
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-800/70 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} ASTRA Surgical Training Platform. Independent original implementation.</p>
          <p className="font-mono-tech">v1.0.0 · Local-First Vision Engine · Zero Video Upload</p>
        </div>
      </div>
    </footer>
  );
}
