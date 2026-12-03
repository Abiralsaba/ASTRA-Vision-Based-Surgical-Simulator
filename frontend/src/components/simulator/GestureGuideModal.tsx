import { Hand, Keyboard, ShieldCheck, X } from 'lucide-react';
import type { HandInteractionSnapshot, SurgicalInstrumentType } from '@astra/vision-engine';

interface Props {
  open: boolean;
  onClose: () => void;
  activeInstrument: SurgicalInstrumentType;
  leftHand: HandInteractionSnapshot;
  rightHand: HandInteractionSnapshot;
}

const INSTRUMENT_NOTES: Record<SurgicalInstrumentType, string> = {
  forceps: 'Thumb-index pinch closes serrated jaws continuously; hold pinch to maintain strict object ownership.',
  scalpel: 'Deliberate pinch-hold arms the cutting blade only while contacting the dermal plane; opening hand disarms instantly.',
  scissors: 'Close index and middle fingers in a scissor gesture (or tight pinch) to execute controlled shear cuts.',
  needle_holder: 'Pinch-hold to grip curved needle, then rotate wrist (pronation/supination) to arc cleanly across margins.',
  probe: 'Point with index finger to raycast anatomical landmarks; brief pinch selects or confirms quiz structure.',
};

export function GestureGuideModal({
  open,
  onClose,
  activeInstrument,
  leftHand,
  rightHand,
}: Props) {
  if (!open) return null;

  const renderHandCard = (hand: HandInteractionSnapshot) => {
    const pct = Math.round((1 - hand.jawOpen) * 100);
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3">
        <div className="flex items-center justify-between font-mono-tech text-[11px]">
          <span className="uppercase text-cyan-300">{hand.side} Hand</span>
          <span
            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
              hand.isFrozen
                ? 'bg-rose-500/20 text-rose-300'
                : hand.heldObjectId
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-slate-800 text-slate-300'
            }`}
          >
            {hand.state}
          </span>
        </div>
        <div className="mt-2">
          <div className="flex justify-between font-mono-tech text-[10px] text-slate-400">
            <span>Pinch Closure</span>
            <span>{pct}% · Roll {Math.round((hand.wristRollRad * 180) / Math.PI)}°</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all"
              style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
            />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="astra-glass absolute top-16 right-4 z-30 w-80 rounded-2xl border border-cyan-500/30 p-4 text-xs shadow-2xl">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-white">
          <Hand className="h-4 w-4 text-cyan-400" /> Gesture & Safety Guide
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          aria-label="Close gesture guide"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-3">
        <p className="font-mono-tech text-[10px] uppercase text-cyan-300">
          Active Tool: {activeInstrument.replace('_', ' ')}
        </p>
        <p className="mt-1 leading-relaxed text-slate-300">{INSTRUMENT_NOTES[activeInstrument]}</p>
      </div>

      <div className="mt-3 grid gap-2">
        {renderHandCard(leftHand)}
        {renderHandCard(rightHand)}
      </div>

      <div className="mt-3 border-t border-slate-800 pt-3">
        <p className="flex items-center gap-1.5 font-mono-tech text-[10px] uppercase text-slate-400">
          <Keyboard className="h-3.5 w-3.5 text-teal-400" /> Quick Shortcuts
        </p>
        <div className="mt-2 grid grid-cols-2 gap-1.5 font-mono-tech text-[10px] text-slate-300">
          <span>P / Esc : Pause</span>
          <span>R : Restart</span>
          <span>F : Fullscreen</span>
          <span>M : Mute Audio</span>
          <span>G : Toggle Guide</span>
          <span>1–5 : Switch Tool</span>
        </div>
      </div>

      <p className="mt-3 flex items-center gap-1 text-[10px] text-emerald-300/90">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
        Tracking loss &gt; 180ms freezes instruments safely.
      </p>
    </div>
  );
}
