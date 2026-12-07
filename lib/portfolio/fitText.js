import { useEffect, useLayoutEffect, useRef, useState } from "react";

// useLayoutEffect warns during SSR; fall back to useEffect on the server.
const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * Largest size on the grid max, max - step, ... (never below min) for which
 * `fits(size)` is true. Returns `min` if none fit.
 */
export function fitFontSize({ max, min, step, fits }) {
  const count = Math.floor((max - min) / step + 1e-9);
  for (let k = 0; k <= count; k += 1) {
    const size = Math.round((max - k * step) * 10000) / 10000;
    if (fits(size)) return size;
  }
  return min;
}

/**
 * Pick the largest font size (in cqw) at which the text fits inside the box.
 * Attach `boxRef` to the fixed-size container and `textRef` to the text element
 * (a child with width 100%). With a fixed `lineHeight` (cqw), the line height
 * shrinks with the font once the font floor is reached. Re-fits on mount, text change, font load, and resize.
 */
export function useFitText(text, { max = 2.4, min = 0.9, step = 0.05, lineHeight, shrinkStep = 0.02 } = {}) {
  const boxRef = useRef(null);
  const textRef = useRef(null);
  const [size, setSize] = useState(max);
  const [lh, setLh] = useState(lineHeight);

  useIsoLayoutEffect(() => {
    const box = boxRef.current;
    const el = textRef.current;
    if (!box || !el) return undefined;
    let cancelled = false;

    const run = () => {
      if (cancelled) return;
      const hasLh = typeof lineHeight === "number";
      const apply = (s, l) => {
        el.style.fontSize = `${s}cqw`;
        if (hasLh) el.style.lineHeight = `${l}cqw`;
      };
      const fitsBox = () => el.scrollHeight <= box.clientHeight && el.scrollWidth <= box.clientWidth;
      const fits = (s) => {
        apply(s, lineHeight);
        return fitsBox();
      };
      let best = fitFontSize({ max, min, step, fits });
      let bestLh = lineHeight;
      apply(best, bestLh);
      if (hasLh && !fitsBox()) {
        // Font floor reached: scale font and line height together, never below
        // a quarter of the floor. If it still overflows, the text stays visible.
        let scale = 1;
        while (scale > 0.25) {
          scale = Math.round((scale - shrinkStep) * 10000) / 10000;
          apply(min * scale, lineHeight * scale);
          if (fitsBox()) break;
        }
        best = min * scale;
        bestLh = lineHeight * scale;
      }
      setSize(best);
      setLh(bestLh);
    };

    run();
    if (typeof document !== "undefined" && document.fonts && document.fonts.ready) {
      document.fonts.ready.then(run, () => {});
    }
    let ro;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(run);
      ro.observe(box);
    }
    return () => {
      cancelled = true;
      if (ro) ro.disconnect();
    };
  }, [text, max, min, step, lineHeight, shrinkStep]);

  return [boxRef, textRef, size, lh];
}
