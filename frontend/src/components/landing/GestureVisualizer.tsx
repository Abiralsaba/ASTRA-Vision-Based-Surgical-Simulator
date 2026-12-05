import { useState } from 'react';

export function GestureVisualizer() {
  const [closure, setClosure] = useState(35);
  const t = closure / 100;
  const thumb = [55 + 29 * t, 76 - 23 * t];
  const index = [96 - 10 * t, 21 + 29 * t];
  const jaw = 19 - 17 * t;

  return (
    <div className="gesture-demo">
      <div className="gesture-instruments">
        <figure>
          <figcaption>Hand tracking</figcaption>
          <svg viewBox="0 0 225 132" aria-label="Hand landmarks showing the selected pinch distance" role="img">
            <g fill="none" stroke="#98b0b4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M92 116 L67 91 L85 65 L106 61 L123 64 L137 72 L119 108 Z" fill="#748f9528" />
              <path d={`M92 116 L67 91 L49 80 L${thumb[0]} ${thumb[1]} M85 65 L89 44 L${index[0]} ${index[1]}`} />
              <path d="M106 61 L111 36 L114 13 M123 64 L132 44 L138 23 M137 72 L149 59 L156 44" />
              <path d={`M${thumb.join(' ')} L${index.join(' ')}`} stroke="#98dd76" strokeDasharray="2 4" />
            </g>
            {[[92,116],[67,91],[49,80],[85,65],[89,44],[106,61],[111,36],[114,13],[123,64],[132,44],[138,23],[137,72],[149,59],[156,44],[119,108]].map(([x,y]) =>
              <circle key={x + '-' + y} cx={x} cy={y} r="2.6" fill="#cde3e5" />)}
            {[thumb, index].map(([x,y], i) => <circle key={i} cx={x} cy={y} r="4.5" fill="#9ae471" />)}
          </svg>
        </figure>
        <figure>
          <figcaption>Grasper response</figcaption>
          <svg viewBox="0 0 225 132" aria-label="Instrument jaws opening and closing with the pinch control" role="img">
            <g transform="translate(107 74) rotate(-22)" strokeLinecap="round">
              <path d="M1 0 H126" stroke="#83989e" strokeWidth="10" /><path d="M1 -2 H126" stroke="#e2eff0" strokeWidth="2" />
              {[-jaw,jaw].map(angle => <path key={angle < 0 ? 'upper' : 'lower'} d="M1 0 Q-18 -2 -42 0" fill="none" stroke="#d9e7e9" strokeWidth="4" transform={'rotate(' + angle + ')'} />)}
              <circle r="5" fill="#9ae471" />
            </g>
          </svg>
        </figure>
      </div>
      <div className="pinch-control"><label htmlFor="pinch-demo">Try a pinch</label>
        <input id="pinch-demo" type="range" min="0" max="100" value={closure}
          aria-valuetext={closure + '% closed'} onChange={event => setClosure(Number(event.target.value))} />
        <output htmlFor="pinch-demo">{closure}% closed</output>
      </div>
    </div>
  );
}
