import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { createPortfolioHandler } from "../portfolioHandler.js";
import { getSample } from "../sample.js";

// Feature: daily-grind-content-pipeline, Property 22: The sample query is ignored outside development
// **Validates: Requirements 15.5**

const sampleArb = fc.oneof(
    fc.constantFrom("full", "partial", "empty"),
    fc.string(),
);

const nodeEnvArb = fc.oneof(
    fc.constantFrom("production", "test", undefined),
    fc.string().filter((s) => s !== "development"),
);

const itemArb = fc.record({
    id: fc.string(),
    title: fc.string(),
    type: fc.constantFrom("project", "writing"),
    status: fc.string(),
    url: fc.string(),
});

const snapshotArb = fc.option(
    fc.record({
        fresh: fc.array(itemArb, { maxLength: 4 }),
        works: fc.array(itemArb, { maxLength: 4 }),
        updatedAt: fc.string(),
    }),
    { nil: null },
);

function requestFor(sample) {
    return new Request(`http://localhost/api/portfolio?sample=${encodeURIComponent(sample)}`);
}

describe("Property 22: The sample query is ignored outside development", () => {
    it("returns the stored snapshot (or the empty snapshot) regardless of sample", async () => {
        await fc.assert(
            fc.asyncProperty(sampleArb, nodeEnvArb, snapshotArb, async (sample, nodeEnv, snapshot) => {
                const handler = createPortfolioHandler({
                    readSnapshot: async () => snapshot,
                    nodeEnv,
                });
                const res = await handler(requestFor(sample));
                expect(res.status).toBe(200);
                const body = await res.json();
                const expected = snapshot
                    ? {
                          fresh: snapshot.fresh,
                          works: snapshot.works,
                          updatedAt: snapshot.updatedAt,
                      }
                    : { fresh: [], works: [], updatedAt: null };
                expect(body).toEqual(expected);
            }),
            { numRuns: 100 },
        );
    });

    it("control: in development the three valid values return samples", async () => {
        const handler = createPortfolioHandler({
            readSnapshot: async () => null,
            nodeEnv: "development",
        });
        for (const kind of ["full", "partial", "empty"]) {
            const res = await handler(requestFor(kind));
            expect(await res.json()).toEqual(JSON.parse(JSON.stringify(getSample(kind))));
        }
    });
});
