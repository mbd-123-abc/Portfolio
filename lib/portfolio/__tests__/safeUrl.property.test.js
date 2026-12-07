import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { safeUrl } from "../sanitize.js";

// Feature: daily-grind-content-pipeline, Property 19: Only http and https URLs survive
// **Validates: Requirements 10.7**

function parsesAsHttp(s) {
  try {
    const p = new URL(s).protocol;
    return p === "http:" || p === "https:";
  } catch {
    return false;
  }
}

const schemeUrl = fc
  .tuple(
    fc.constantFrom("http", "https", "javascript", "data", "ftp", "file", "HTTP", "Https"),
    fc.oneof(fc.webUrl().map((u) => u.replace(/^[a-z]+:\/\//i, "")), fc.string())
  )
  .chain(([scheme, rest]) =>
    fc.constantFrom(`${scheme}://${rest}`, `${scheme}:${rest}`, ` ${scheme}://${rest}`)
  );

const input = fc.oneof(fc.string(), fc.webUrl(), schemeUrl);

describe("safeUrl property", () => {
  it("Property 19: Only http and https URLs survive", () => {
    fc.assert(
      fc.property(input, (s) => {
        const out = safeUrl(s);
        if (parsesAsHttp(s)) {
          expect(out).toBe(s);
        } else {
          expect(out).toBeUndefined();
        }
      }),
      { numRuns: 200 }
    );
  });
});
