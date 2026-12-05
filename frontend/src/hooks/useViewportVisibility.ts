import { useEffect, useRef, useState } from 'react';

interface ViewportVisibilityOptions {
  /** Margin to start mounting heavy 3D canvases before they scroll into view. */
  mountMargin?: string;
  /** Margin around viewport where the WebGL frameloop stays actively rendering. */
  activeMargin?: string;
  /** Start mounted immediately (true for above-the-fold hero scenes). */
  eager?: boolean;
}

/**
 * Tracks whether a heavy 3D stage is near the viewport (for lazy mounting)
 * and currently visible (for pausing off-screen WebGL frameloops to keep scrolling at 120 FPS).
 */
export function useViewportVisibility<T extends HTMLElement = HTMLDivElement>({
  mountMargin = '500px 0px',
  activeMargin = '180px 0px',
  eager = false,
}: ViewportVisibilityOptions = {}) {
  const ref = useRef<T | null>(null);
  const [hasApproached, setHasApproached] = useState(eager);
  const [isVisible, setIsVisible] = useState(eager);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setHasApproached(true);
      setIsVisible(true);
      return;
    }

    const activeObs = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setIsVisible(entry.isIntersecting);
        if (entry.isIntersecting) setHasApproached(true);
      },
      { rootMargin: activeMargin, threshold: 0.01 }
    );
    activeObs.observe(el);

    let mountObs: IntersectionObserver | null = null;
    if (!eager) {
      mountObs = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting) {
            setHasApproached(true);
            mountObs?.disconnect();
          }
        },
        { rootMargin: mountMargin, threshold: 0.01 }
      );
      mountObs.observe(el);
    }

    return () => {
      activeObs.disconnect();
      mountObs?.disconnect();
    };
  }, [activeMargin, mountMargin, eager]);

  return { ref, hasApproached, isVisible };
}
