import { describe, it, expect, vi, afterEach } from "vitest";
import fc from "fast-check";
import { runPipeline } from "../pipeline.js";
import { buildSnapshot } from "../rank.js";

// Feature: daily-grind-content-pipeline, Property 16: A failing source is replaced by its previous items
// **Validates: Requirements 8.2, 8.3**

const NAMES = ["github", "vercel", "drive", "blog"];

const dateArb = fc
  .integer({ min: 0, max: 6 })
  .map((d) => new Date(Date.UTC(2024, 0, 1 + d)).toISOString());

// Unique titles and ids across the whole run, so no repo/private-repo collisions.
function itemsArb(prefix, sources) {
  return fc
    .array(
      fc.record({
        source: fc.constantFrom(...sources),
        status: fc.constantFrom("finished", "wip"),
        date: dateArb,
      }),
      { maxLength: 12 }
    )
    .map((list) =>
      list.map(({ source, status, date }, i) => ({
        id: `${source}:${prefix}-${i}`,
        title: `${prefix}-${source}-${i}`,
        type: "code",
        status,
        source,
        date,
      }))
    );
}

const scenarioArb = fc
  .subarray(NAMES, { minLength: 1, maxLength: 3 })
  .chain((failed) => {
    const ok = NAMES.filter((n) => !failed.includes(n));
    return fc.record({
      failed: fc.constant(failed),
      previous: itemsArb("prev", NAMES),
      fresh: itemsArb("new", ok),
    });
  });

function makeStore(previous) {
  const state = { snapshot: null };
  return {
    state,
    readSnapshot: async () => ({
      fresh: previous.filter((i) => i.status === "finished"),
      works: previous.filter((i) => i.status === "wip"),
      updatedAt: "2024-01-01T00:00:00.000Z",
    }),
    writeSnapshot: async (s) => {
      state.snapshot = s;
    },
  };
}

describe("Property 16: A failing source is replaced by its previous items", () => {
  afterEach(() => vi.restoreAllMocks());

  it("reuses previous items of failed sources and keeps new items of ok sources", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await fc.assert(
      fc.asyncProperty(scenarioArb, async ({ failed, previous, fresh }) => {
        const store = makeStore(previous);
        const sources = {};
        for (const name of NAMES) {
          sources[name] = failed.includes(name)
            ? async () => {
                throw new Error("boom");
              }
            : async () => fresh.filter((i) => i.source === name);
        }

        const result = await runPipeline(
          { sources, store },
          { dryRun: false }
        );

        for (const name of NAMES) {
          expect(result.sources[name]).toBe(failed.includes(name) ? "failed" : "ok");
        }
        expect(result.allFailed).toBe(false);
        expect(result.wrote).toBe(true);

        const expected = buildSnapshot([
          ...fresh,
          ...previous.filter((i) => failed.includes(i.source)),
        ]);
        const { updatedAt, ...actual } = result.snapshot;
        expect(actual).toEqual(expected);
        const { updatedAt: _w, ...written } = store.state.snapshot;
        expect(written).toEqual(expected);
      }),
      { numRuns: 100 }
    );
  });
});
