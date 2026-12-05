import { useEffect } from 'react';
import Lenis from 'lenis';
import { useAstraStore } from '../../store/useAstraStore';

declare global {
  interface Window {
    __astraScrollY?: number;
  }
}

/**
 * Bugatti-inspired inertial luxury smooth scroll controller powered by Lenis.
 * Active exclusively while the Landing Page is mounted; respects reduced-motion preferences
 * and cleanly tears down when navigating to simulator or internal routes.
 */
export function SmoothScrollProvider() {
  const reducedMotion = useAstraStore((s) => s.reducedMotion);

  useEffect(() => {
    const prefersReduced =
      reducedMotion ||
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    if (prefersReduced) {
      window.__astraScrollY = undefined;
      return;
    }

    const lenis = new Lenis({
      duration: 1.28,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
      wheelMultiplier: 0.92,
      touchMultiplier: 1.35,
      autoRaf: false,
    });

    lenis.on('scroll', ({ animatedScroll }) => {
      window.__astraScrollY = animatedScroll;
    });

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    // Intercept same-page anchor links (#anatomy, #training-demo, #about) for silky inertial glide
    const onAnchorClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement | null)?.closest('a[href^="#"]') as HTMLAnchorElement | null;
      if (!target) return;
      const hash = target.getAttribute('href');
      if (!hash || hash === '#') return;
      const dest = document.querySelector(hash) as HTMLElement | null;
      if (!dest) return;
      e.preventDefault();
      lenis.scrollTo(dest, {
        duration: 1.45,
        easing: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
      });
      window.history.replaceState(null, '', hash);
    };

    document.addEventListener('click', onAnchorClick);

    return () => {
      document.removeEventListener('click', onAnchorClick);
      cancelAnimationFrame(rafId);
      lenis.destroy();
      window.__astraScrollY = undefined;
    };
  }, [reducedMotion]);

  return null;
}
