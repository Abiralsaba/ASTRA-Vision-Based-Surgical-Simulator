interface StripProps {
  items: string[];
  reverse?: boolean;
  speedSec?: number;
}

/**
 * Seamless infinite GPU-composited rolling surgical capability ribbon with soft edge masks.
 */
export function KineticTelemetryStrip({ items, reverse = false, speedSec = 38 }: StripProps) {
  const repeated = [...items, ...items];

  return (
    <div className="kinetic-strip" aria-hidden="true">
      <div
        className={`kinetic-strip-track ${reverse ? 'is-reverse' : ''}`}
        style={{ animationDuration: `${speedSec}s` }}
      >
        {repeated.map((label, idx) => (
          <span key={idx} className="kinetic-strip-item">
            <i className="kinetic-star">✦</i>
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

interface GhostProps {
  topLine: string;
  bottomLine: string;
}

/**
 * Whisper-quiet monumental outlined typography slowly rolling behind dark editorial sections.
 * Uses transparent fill + razor-thin translucent stroke so foreground cards stay effortlessly legible.
 */
export function KineticGhostBackdrop({ topLine, bottomLine }: GhostProps) {
  return (
    <div className="kinetic-ghost-backdrop" aria-hidden="true">
      <div className="kinetic-ghost-row">
        <div className="kinetic-ghost-track">
          <span>{topLine}</span>
          <span>{topLine}</span>
        </div>
      </div>
      <div className="kinetic-ghost-row">
        <div className="kinetic-ghost-track is-reverse">
          <span>{bottomLine}</span>
          <span>{bottomLine}</span>
        </div>
      </div>
    </div>
  );
}
