import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { toIsoUtc } from "../sanitize.js";

// Feature: daily-grind-content-pipeline, Property 9: Timestamps normalize to the same instant in UTC
// **Validates: Requirements 6.1**

// 1970-01-01 .. 2099-12-31 keeps the year at four digits in every form.
const instantMs = fc.integer({ min: 0, max: 4102444799000 });
const pad = (n, w = 2) => String(n).padStart(w, "0");

function withOffset(ms, offsetMinutes) {
  const d = new Date(ms + offsetMinutes * 60000);
  const sign = offsetMinutes < 0 ? "-" : "+";
  const abs = Math.abs(offsetMinutes);
  return (
    `${d.getUTCFullYear()}`.padStart(4, "0") +
    `-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}` +
    `.${pad(d.getUTCMilliseconds(), 3)}${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
  );
}

describe("toIsoUtc", () => {
  it("Property 9: epoch ms, Z strings and offset strings normalize to the same UTC instant", () => {
    const offsetMinutes = fc.integer({ min: -14 * 60, max: 14 * 60 });
    fc.assert(
      fc.property(instantMs, offsetMinutes, (ms, off) => {
        const inputs = [ms, new Date(ms).toISOString(), withOffset(ms, off)];
        for (const input of inputs) {
          const out = toIsoUtc(input);
          expect(typeof out).toBe("string");
          expect(out.endsWith("Z")).toBe(true);
          expect(Date.parse(out)).toBe(ms);
        }
      }),
      { numRuns: 200 }
    );
  });
});
