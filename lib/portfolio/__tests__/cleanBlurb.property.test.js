import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { cleanBlurb } from "../sanitize.js";

// Feature: daily-grind-content-pipeline, Property 14: Cleaned blurbs are plain text of at most 120 characters
// **Validates: Requirements 7.8**
describe("Feature: daily-grind-content-pipeline, Property 14: Cleaned blurbs are plain text of at most 120 characters", () => {
  const noisy = fc.oneof(
    fc.string({ unit: "binary", maxLength: 400 }),
    fc.string({ unit: "grapheme", maxLength: 400 }),
    fc.array(
      fc.oneof(
        fc.constantFrom("*", "_", "`", "#", "[", "]", " ", "\t", "\n", "\r\n", "\u00a0", "\u2028", "\u0000", "\u007f", "\u0085", "😀"),
        fc.string({ maxLength: 10 }),
      ),
      { maxLength: 150 },
    ).map((parts) => parts.join("")),
  );

  it("output is plain text of at most 120 characters", () => {
    fc.assert(
      fc.property(noisy, (input) => {
        const out = cleanBlurb(input);
        expect(out.length).toBeLessThanOrEqual(120);
        expect(out).not.toMatch(/[\u0000-\u001f\u007f-\u009f]/);
        expect(out).not.toMatch(/[*_`#[\]]/);
        expect(out).not.toMatch(/\s{2,}/);
      }),
      { numRuns: 200 },
    );
  });
});

describe("cleanBlurb dashes and sentences", () => {
  const withDashes = fc
    .array(fc.oneof(fc.constantFrom("\u2014", "\u2013", ".", "!", "?", ". ", "? ", "! ", " ", "a", "word"), fc.string({ maxLength: 8 })), { maxLength: 60 })
    .map((p) => p.join(""));

  it("never contains em or en dashes and is at most one sentence", () => {
    fc.assert(
      fc.property(withDashes, (input) => {
        const out = cleanBlurb(input);
        expect(out).not.toMatch(/[\u2013\u2014]/);
        expect(out).not.toMatch(/[.!?]\s+\S/);
      }),
      { numRuns: 200 },
    );
  });

  it("turns a multi-sentence reply with dashes into one sentence", () => {
    expect(cleanBlurb("Builds a tool \u2014 fast. It also does more! Really.")).toBe("Builds a tool, fast.");
    expect(cleanBlurb("Range 1\u20135 works")).toBe("Range 1, 5 works");
  });
});
