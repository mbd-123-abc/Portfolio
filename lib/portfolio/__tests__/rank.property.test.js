import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { buildSnapshot } from "../rank.js";

// Feature: daily-grind-content-pipeline, Property 10: Ranking equals a reference sort, and input order does not matter
// **Validates: Requirements 6.2, 6.4, 6.5, 6.6, 6.7**

// A small pool of dates so duplicates are common.
const dateArb = fc
  .integer({ min: 0, max: 6 })
  .map((d) => new Date(Date.UTC(2024, 0, 1 + d)).toISOString());

const candidatesArb = fc
  .uniqueArray(fc.integer({ min: 0, max: 999 }), { maxLength: 25 })
  .chain((ids) =>
    fc.tuple(
      ...ids.map((n) =>
        fc.record({
          source: fc.constantFrom("github", "vercel", "drive", "blog"),
          status: fc.constantFrom("finished", "wip"),
          date: dateArb,
        }).map(({ source, status, date }) => ({
          id: `${source}:item-${n}`,
          title: `item-${n}`,
          type: "code",
          status,
          source,
          date,
        }))
      )
    )
  );

function reference(candidates, status) {
  return candidates
    .filter((c) => c.status === status)
    .sort((a, b) => {
      const ta = new Date(a.date).getTime();
      const tb = new Date(b.date).getTime();
      if (ta !== tb) return tb - ta;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    })
    .slice(0, 3);
}

describe("Property 10: ranking", () => {
  it("equals a reference sort and ignores input order", () => {
    fc.assert(
      fc.property(candidatesArb, fc.infiniteStream(fc.nat()), (candidates, rnd) => {
        const result = buildSnapshot(candidates);
        const expectedFresh = reference(candidates, "finished");
        const expectedWorks = reference(candidates, "wip");
        expect(result.fresh).toEqual(expectedFresh);
        expect(result.works).toEqual(expectedWorks);
        const count = (s) => candidates.filter((c) => c.status === s).length;
        expect(result.fresh).toHaveLength(Math.min(3, count("finished")));
        expect(result.works).toHaveLength(Math.min(3, count("wip")));

        // Fisher-Yates shuffle driven by the generated stream.
        const shuffled = [...candidates];
        const it = rnd[Symbol.iterator]();
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = it.next().value % (i + 1);
          [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        expect(buildSnapshot(shuffled)).toEqual(result);
      }),
      { numRuns: 200 }
    );
  });
});
