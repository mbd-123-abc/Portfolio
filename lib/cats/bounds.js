import {
  BASE_CAT_SIZE,
  EDGE_BAND,
  MOBILE_BREAKPOINT,
  MOBILE_CAT_MAX_FRACTION,
} from "./constants";

// Non-finite or negative numbers become 0 so no computation yields NaN.
function safe(n) {
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * Cat size in px for a viewport. Below the mobile breakpoint the size is
 * capped at 20% of the width. Never larger than the smaller viewport side.
 */
export function catSizeFor(viewport) {
  const w = safe(viewport?.w);
  const h = safe(viewport?.h);
  let size = BASE_CAT_SIZE;
  if (w < MOBILE_BREAKPOINT) size = Math.min(size, w * MOBILE_CAT_MAX_FRACTION);
  return Math.min(size, w, h);
}

/**
 * Allowed range for a cat's top-left position, as {minX, maxX, minY, maxY}.
 * "cafe" uses the whole viewport; any other zone uses the bottom 20%.
 * If the viewport is smaller than the cat, the range collapses to a point
 * at the origin side, so the result is always finite with min <= max.
 */
export function roamBounds(zone, viewport, catSize) {
  const w = safe(viewport?.w);
  const h = safe(viewport?.h);
  const size = Math.min(safe(catSize), w, h);

  const maxX = Math.max(0, w - size);
  const maxY = Math.max(0, h - size);

  let minY = 0;
  if (zone !== "cafe") {
    // The band must be at least one cat tall so a cat can fit inside it.
    const band = Math.max(h * EDGE_BAND, size);
    minY = Math.max(0, h - band);
  }
  return { minX: 0, maxX, minY: Math.min(minY, maxY), maxY };
}

/** Clamp a top-left position into bounds. `size` is accepted for API parity. */
export function clampToBounds(pos, size, bounds) {
  const { minX, maxX, minY, maxY } = bounds;
  const x = Number.isFinite(pos?.x) ? pos.x : minX;
  const y = Number.isFinite(pos?.y) ? pos.y : minY;
  return {
    x: Math.min(Math.max(x, minX), maxX),
    y: Math.min(Math.max(y, minY), maxY),
  };
}
