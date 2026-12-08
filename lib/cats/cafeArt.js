// Art-space geometry for the Cafe page (Requirements 11-12).
// Positions are fractions (u, v in 0..1) of Cafe.png. Pure helpers; the only
// DOM access is the optional imgEl.getBoundingClientRect() in artRect.

export const ART_W = 1944;
export const ART_H = 1294;
export const ART_ASPECT = ART_W / ART_H;

// Art height in the reference screenshot; pointer thresholds scale by rect.height / REF_HEIGHT.
export const REF_HEIGHT = 554;
export const CAT_HEIGHT_FRACTION = 0.13;

// Walkable horizontal segments, measured on Cafe.png (px / 1944, px / 1294).
// v is the line a cat's feet stand on.
export const SURFACES = [
  // Wooden floor along the bottom, right of the flower pot, in front of the rug edge.
  { id: "floor", u0: 0.11, u1: 0.68, v: 0.955 },
  // Flower rug, in front of the round table's pedestal base (which ends near y=1125).
  { id: "rug", u0: 0.15, u1: 0.46, v: 0.905 },
  // Coding counter top, left of the laptop (laptop base starts at x~1035).
  { id: "counterLeft", u0: 0.487, u1: 0.53, v: 0.505 },
  // Counter top between the laptop and the display case, by the mug.
  { id: "counterRight", u0: 0.69, u1: 0.72, v: 0.485 },
  // Top of the pastry display case.
  { id: "caseTop", u0: 0.745, u1: 0.9, v: 0.475 },
  // Window sill, left of the potted plant.
  { id: "sill", u0: 0.25, u1: 0.335, v: 0.512 },
];

// Bowls on the floor between the legs of the tall stool, below its footrest ring.
export const BOWLS = {
  ginger: { u: 0.595, v: 0.875 },
  shadow: { u: 0.535, v: 0.805 },
};

/**
 * Displayed image rectangle {left, top, width, height} in viewport pixels.
 * With imgEl (mobile, or any layout where the img box is the source of truth),
 * the live bounding box is used. On mobile the img is height:100dvh with
 * natural width inside a horizontally scrolling box, so its rect.left changes
 * with scroll: re-read it on scroll/resize/load.
 * Without imgEl: object-contain inside viewport {width, height}.
 */
export function artRect(viewport, imgEl) {
  if (imgEl && typeof imgEl.getBoundingClientRect === "function") {
    const r = imgEl.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      return { left: r.left, top: r.top, width: r.width, height: r.height };
    }
  }
  const vw = viewport?.width ?? 0;
  const vh = viewport?.height ?? 0;
  if (vw <= 0 || vh <= 0) return { left: 0, top: 0, width: 0, height: 0 };
  let width = vw;
  let height = vw / ART_ASPECT;
  if (height > vh) {
    height = vh;
    width = vh * ART_ASPECT;
  }
  return { left: (vw - width) / 2, top: (vh - height) / 2, width, height };
}

export function toScreen({ u, v }, rect) {
  return { x: rect.left + u * rect.width, y: rect.top + v * rect.height };
}

export function toArt({ x, y }, rect) {
  if (!rect.width || !rect.height) return { u: 0, v: 0 };
  return { u: (x - rect.left) / rect.width, v: (y - rect.top) / rect.height };
}

export function catSizeForRect(rect) {
  return CAT_HEIGHT_FRACTION * rect.height;
}

export function pxScale(rect) {
  return rect.height / REF_HEIGHT;
}

export function getSurface(id) {
  return SURFACES.find((s) => s.id === id);
}

export function clampU(surface, u) {
  return Math.min(surface.u1, Math.max(surface.u0, u));
}

/** Point on a surface at u (clamped to the segment). */
export function pointOnSurface(surface, u) {
  return { u: clampU(surface, u), v: surface.v };
}

/** Surface center point. */
export function surfaceCenter(surface) {
  return { u: (surface.u0 + surface.u1) / 2, v: surface.v };
}

/** Distance in art fractions from (u, v) to a surface segment, weighting v by the aspect ratio. */
export function distanceToSurface(pt, surface) {
  const du = (pt.u - clampU(surface, pt.u)) * ART_ASPECT;
  const dv = pt.v - surface.v;
  return Math.hypot(du, dv);
}

/** Nearest surface to an art point. Optional `candidates` restricts the ids or surfaces considered. */
export function nearestSurface(pt, candidates = SURFACES) {
  let best = null;
  let bestD = Infinity;
  for (const s of candidates) {
    const surf = typeof s === "string" ? getSurface(s) : s;
    if (!surf) continue;
    const d = distanceToSurface(pt, surf);
    if (d < bestD) {
      bestD = d;
      best = surf;
    }
  }
  return best;
}

/** Whether a point lies on a surface within tolerance in v (default 0.005) and within its u range. */
export function isOnSurface(pt, surface, tol = 0.005) {
  return Math.abs(pt.v - surface.v) <= tol && pt.u >= surface.u0 - 1e-9 && pt.u <= surface.u1 + 1e-9;
}
