'use client';

import { useCallback, useRef, type RefObject } from 'react';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Cinematic screen change: letterbox bars + iris wipe with the logo flash.
// `swap` runs while the screen is fully covered.
export function useCinematic(appRef: RefObject<HTMLElement | null>, irisRef: RefObject<HTMLElement | null>) {
  const busy = useRef(false);
  return useCallback(
    async (swap: () => void, opts: { x?: number; y?: number; hold?: number } = {}) => {
      const app = appRef.current;
      const iris = irisRef.current;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!app || !iris || reduce) return swap();
      if (busy.current) return swap();
      busy.current = true;
      const r = app.getBoundingClientRect();
      const at = `${opts.x != null ? opts.x - r.left : r.width / 2}px ${opts.y != null ? opts.y - r.top : r.height / 2}px`;
      const hold = opts.hold ?? 600;
      app.classList.add('cine');
      iris.style.display = 'block';
      await iris.animate(
        [{ clipPath: `circle(0px at ${at})` }, { clipPath: `circle(${Math.hypot(r.width, r.height)}px at ${at})` }],
        { duration: 560, easing: 'cubic-bezier(.65,0,.25,1)', fill: 'forwards' }
      ).finished;
      iris.querySelector('.m')?.animate(
        [
          { opacity: 0, transform: 'scale(.4) rotate(-25deg)' },
          { opacity: 1, transform: 'scale(1) rotate(0)', offset: 0.5 },
          { opacity: 0, transform: 'scale(1.6) rotate(12deg)' },
        ],
        { duration: hold, easing: 'ease-out' }
      );
      swap();
      await wait(hold);
      await iris.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 480, fill: 'forwards' }).finished;
      iris.getAnimations().forEach((a) => a.cancel());
      iris.style.display = 'none';
      await wait(200);
      app.classList.remove('cine');
      busy.current = false;
    },
    [appRef, irisRef]
  );
}
