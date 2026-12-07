import { describe, it, expect, vi } from "vitest";
import fc from "fast-check";
import { runPipeline } from "../pipeline.js";

const word = fc.stringMatching(/^[A-Za-z0-9]{1,10}$/);
const date = fc
  .integer({ min: Date.UTC(2020, 0, 1), max: Date.UTC(2030, 0, 1) })
  .map((t) => new Date(t).toISOString());

const candidate = (source) =>
  fc.record({
    id: word.map((w) => `${source}:${w}`),
    title: word,
    type: fc.constantFrom("code", "writing", "design"),
    status: fc.constantFrom("finished", "wip"),
    source: fc.constant(source),
    date,
    sourceText: fc.option(word, { nil: undefined }),
  });

const scenario = fc.record({
  github: fc.array(candidate("github"), { maxLength: 6 }),
  vercel: fc.array(candidate("vercel"), { maxLength: 6 }),
  drive: fc.array(candidate("drive"), { maxLength: 6 }),
  blog: fc.array(candidate("blog"), { maxLength: 6 }),
});

function makeStore() {
  let snapshot = null;
  return {
    readSnapshot: async () => snapshot,
    writeSnapshot: vi.fn(async (s) => {
      snapshot = s;
    }),
  };
}

const makeSources = (s) => ({
  github: async () => s.github,
  vercel: async () => s.vercel,
  drive: async () => s.drive,
  blog: async () => s.blog,
});

const ids = (snap) => ({
  fresh: snap.fresh.map((i) => i.id),
  works: snap.works.map((i) => i.id),
});

// Feature: daily-grind-content-pipeline, Property 23: A dry run has no side effects
// **Validates: Requirements 15.10**
describe("Feature: daily-grind-content-pipeline, Property 23: A dry run has no side effects", () => {
  it("makes no store writes or preview fetches and ranks like a normal run", async () => {
    await fc.assert(
      fc.asyncProperty(scenario, async (s) => {
        const now = () => new Date("2025-01-01T00:00:00Z");

        const dryStore = makeStore();
        const fetchVercelPreview = vi.fn(async () => "https://img.example.com/a.png");
        const fetchDrivePreview = vi.fn(async () => ({ contentType: "image/png", base64: "AAAA" }));
        const dry = await runPipeline(
          { sources: makeSources(s), store: dryStore, fetchVercelPreview, fetchDrivePreview, now },
          { dryRun: true },
        );

        expect(dryStore.writeSnapshot).not.toHaveBeenCalled();
        expect(fetchVercelPreview).not.toHaveBeenCalled();
        expect(fetchDrivePreview).not.toHaveBeenCalled();
        expect(dry.wrote).toBe(false);

        const normalStore = makeStore();
        const normal = await runPipeline({
          sources: makeSources(s),
          store: normalStore,
          now,
        });

        expect(ids(dry.snapshot)).toEqual(ids(normal.snapshot));
      }),
      { numRuns: 100 },
    );
  });
});
