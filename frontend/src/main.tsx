import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

declare global {
  interface Window {
    __astraSetProgressTarget?: (v: number) => void;
    __astraFinishLoader?: (cb?: () => void) => void;
    __astraHeroReady?: boolean;
    __astraRevealed?: boolean;
  }
}

const root = document.getElementById('root')!;

function Client() {
  useEffect(() => {
    const startup = document.getElementById('astra-startup');
    if (!startup) {
      root.inert = false;
      window.__astraRevealed = true;
      window.dispatchEvent(new CustomEvent('astra:revealed'));
      return;
    }

    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isLandingRoute =
      window.location.pathname === '/' ||
      !(/^\/(library|briefing|calibration|simulate|results|dashboard|diagnostics|auth)/.test(window.location.pathname));

    window.__astraSetProgressTarget?.(0.62);

    let cancelled = false;
    let exitTimer: number | undefined;
    let fallbackTimer: number | undefined;
    let startedCurtain = false;

    const liftCurtain = () => {
      if (cancelled || startedCurtain) return;
      startedCurtain = true;

      const beginWipe = () => {
        if (cancelled) return;
        root.inert = false;
        window.__astraRevealed = true;
        window.dispatchEvent(new CustomEvent('astra:revealed'));
        startup.classList.add('is-leaving');
        startup.inert = true;

        if (reduceMotion) {
          startup.remove();
        } else {
          exitTimer = window.setTimeout(() => {
            startup.remove();
          }, 820);
        }
      };

      if (reduceMotion || typeof window.__astraFinishLoader !== 'function') {
        beginWipe();
      } else {
        window.__astraFinishLoader(beginWipe);
      }
    };

    const waitFonts = document.fonts ? document.fonts.ready.catch(() => undefined) : Promise.resolve();
    const waitHero = isLandingRoute && !window.__astraHeroReady
      ? new Promise<void>((resolve) => {
          const onHeroReady = () => {
            window.removeEventListener('astra:hero-ready', onHeroReady);
            resolve();
          };
          window.addEventListener('astra:hero-ready', onHeroReady, { once: true });
          // Safety cap so non-WebGL / slow networks still lift smoothly
          fallbackTimer = window.setTimeout(() => {
            window.removeEventListener('astra:hero-ready', onHeroReady);
            resolve();
          }, 1650);
        })
      : Promise.resolve();

    const minShowcaseMs = reduceMotion ? 0 : isLandingRoute ? 950 : 420;
    const waitMinBeat = new Promise<void>((resolve) => {
      window.setTimeout(resolve, Math.max(0, minShowcaseMs - performance.now()));
    });

    void waitFonts.then(() => {
      window.__astraSetProgressTarget?.(0.84);
    });

    void Promise.all([waitFonts, waitHero, waitMinBeat]).then(() => {
      liftCurtain();
    });

    return () => {
      cancelled = true;
      clearTimeout(exitTimer);
      clearTimeout(fallbackTimer);
    };
  }, []);

  return <App />;
}

createRoot(root).render(
  <StrictMode>
    <Client />
  </StrictMode>
);
