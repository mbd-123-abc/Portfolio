import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { parsePortfolioResponse } from "../parse.js";
import { safeUrl } from "../sanitize.js";

// Feature: daily-grind-content-pipeline, Property 20: The page parser never throws and returns at most three valid items per row
// **Validates: Requirements 13.4**

const KNOWN = ["id", "title", "type", "status", "date", "source", "url", "blurb", "image"];

const urlish = fc.oneof(
  fc.webUrl(),
  fc.constantFrom("javascript:alert(1)", "data:text/html,x", "ftp://x.com", "not a url", ""),
  fc.string(),
  fc.jsonValue()
);

const validishItem = fc.record(
  {
    id: fc.jsonValue(),
    title: fc.oneof(fc.string(), fc.string(), fc.jsonValue()),
    type: fc.jsonValue(),
    status: fc.jsonValue(),
    date: fc.jsonValue(),
    source: fc.jsonValue(),
    url: urlish,
    blurb: fc.jsonValue(),
    image: urlish,
    extra: fc.jsonValue(),
    __proto__: fc.jsonValue(),
  },
  { requiredKeys: [] }
);

const rowArb = fc.array(fc.oneof(validishItem, fc.jsonValue()), { maxLength: 10 });

const nearMiss = fc.record(
  {
    fresh: fc.oneof(rowArb, fc.jsonValue()),
    works: fc.oneof(rowArb, fc.jsonValue()),
    other: fc.jsonValue(),
  },
  { requiredKeys: [] }
);

const input = fc.oneof(fc.jsonValue(), nearMiss, nearMiss);

function isHttp(s) {
  if (typeof s !== "string") return false;
  try {
    const p = new URL(s).protocol;
    return p === "http:" || p === "https:";
  } catch {
    return false;
  }
}

describe("Property 20: parsePortfolioResponse", () => {
  it("never throws and returns at most three valid items per row", () => {
    fc.assert(
      fc.property(input, (json) => {
        const out = parsePortfolioResponse(json);
        expect(Array.isArray(out.fresh)).toBe(true);
        expect(Array.isArray(out.works)).toBe(true);
        expect(out.fresh.length).toBeLessThanOrEqual(3);
        expect(out.works.length).toBeLessThanOrEqual(3);
        for (const item of [...out.fresh, ...out.works]) {
          expect(typeof item.title).toBe("string");
          for (const key of Object.keys(item)) expect(KNOWN).toContain(key);
          for (const key of ["url", "image"]) {
            if (key in item) {
              expect(isHttp(item[key])).toBe(true);
              expect(safeUrl(item[key])).toBeDefined();
            }
          }
        }
        const wellFormed =
          json !== null &&
          typeof json === "object" &&
          !Array.isArray(json) &&
          Array.isArray(json.fresh) &&
          Array.isArray(json.works);
        if (!wellFormed) {
          expect(out).toEqual({ fresh: [], works: [] });
        }
      }),
      { numRuns: 200 }
    );
  });
});
