import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

const root = document.getElementById('root')!;

function Client() {
  useEffect(() => {
    const startup = document.getElementById('astra-startup');
    if (!startup) {
      root.inert = false;
      return;
    }

    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let exitTimer: number | undefined;
    const readyTimer = window.setTimeout(() => {
      startup.classList.add('is-leaving');
      startup.inert = true;

      const reveal = () => {
        startup.remove();
        root.inert = false;
      };

      if (reduceMotion) reveal();
      else exitTimer = window.setTimeout(reveal, 460);
    }, reduceMotion ? 0 : Math.max(0, 1750 - performance.now()));

    return () => {
      clearTimeout(readyTimer);
      clearTimeout(exitTimer);
    };
  }, []);

  return <App />;
}

createRoot(root).render(
  <StrictMode>
    <Client />
  </StrictMode>
);
