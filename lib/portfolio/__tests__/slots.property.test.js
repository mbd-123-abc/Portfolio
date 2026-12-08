import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { SLOTS, ART_WIDTH, ART_HEIGHT, toPercent, fromPercent } from "../slots.js";
import { MOBILE_SLOTS, MOBILE_ART_WIDTH, MOBILE_ART_HEIGHT } from "../mobileSlots.js";

// Feature: daily-grind-content-pipeline, Property 21: Slot percentages round trip to the original pixels
// **Validates: Requirements 12.2**

const insideRect = fc
  .record({
    x: fc.double({ min: 0, max: ART_WIDTH, noNaN: true }),
    y: fc.double({ min: 0, max: ART_HEIGHT, noNaN: true }),
    fw: fc.double({ min: 0, max: 1, noNaN: true }),
    fh: fc.double({ min: 0, max: 1, noNaN: true }),
  })
  .map(({ x, y, fw, fh }) => ({
    x,
    y,
    w: Math.min((ART_WIDTH - x) * fw, ART_WIDTH - x),
    h: Math.min((ART_HEIGHT - y) * fh, ART_HEIGHT - y),
  }));

const EPS = 1e-9;

describe("Property 21: Slot percentages round trip to the original pixels", () => {
  it("toPercent stays within 0..100 and fromPercent restores the rect within 0.01px", () => {
    fc.assert(
      fc.property(insideRect, (rect) => {
        const p = toPercent(rect);
        for (const k of ["left", "top", "width", "height"]) {
          expect(p[k]).toBeGreaterThanOrEqual(0);
          expect(p[k]).toBeLessThanOrEqual(100 + EPS);
        }
        const back = fromPercent(p);
        for (const k of ["x", "y", "w", "h"]) {
          expect(Math.abs(back[k] - rect[k])).toBeLessThanOrEqual(0.01);
        }
      }),
      { numRuns: 200 }
    );
  });

  it("every rect in MOBILE_SLOTS lies inside 365 x 675 and round-trips", () => {
    expect([MOBILE_ART_WIDTH, MOBILE_ART_HEIGHT]).toEqual([365, 675]);
    const rects = Object.values(MOBILE_SLOTS).flatMap((slots) =>
      Array.isArray(slots) ? slots.flatMap((slot) => Object.values(slot)) : [slots]
    );
    expect(rects.length).toBeGreaterThan(0);
    for (const { rotate, ...r } of rects) {
      void rotate;
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.w).toBeGreaterThanOrEqual(0);
      expect(r.h).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(365);
      expect(r.y + r.h).toBeLessThanOrEqual(675);
      const back = fromPercent(toPercent(r, 365, 675), 365, 675);
      for (const k of ["x", "y", "w", "h"]) expect(Math.abs(back[k] - r[k])).toBeLessThanOrEqual(0.01);
    }
  });

  it("every Works slot has a label rect", () => {
    for (const slot of SLOTS.works) expect(slot.label.w).toBeGreaterThan(0);
  });
  it("every rect in SLOTS lies inside the artwork", () => {
    const rects = Object.values(SLOTS).flatMap((slots) =>
      Array.isArray(slots)
        ? slots.flatMap((slot) => Object.values(slot))
        : [slots]
    );
    expect(rects).toContain(SLOTS.breakingNews);
    expect(rects).toContain(SLOTS.editorial);
    expect(rects.length).toBeGreaterThan(0);
    for (const { rotate, ...r } of rects) {
      void rotate;
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.w).toBeGreaterThanOrEqual(0);
      expect(r.h).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(ART_WIDTH);
      expect(r.y + r.h).toBeLessThanOrEqual(ART_HEIGHT);
    }
  });
});
