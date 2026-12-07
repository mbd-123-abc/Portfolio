import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { createPortfolioHandler } from "../portfolioHandler.js";

const ITEM_KEYS = ["id", "title", "type", "status", "date", "source", "url", "blurb", "image", "private"];
const EXTRA_KEYS = [
    "sourceText", "repo", "token", "accessToken", "apiKey", "description",
    "private", "privateDetails", "readme", "owner", "secret", "html", "raw",
];

const knownFields = fc.record(
    {
        id: fc.string(),
        title: fc.string(),
        type: fc.constantFrom("article", "repo", "doc"),
        status: fc.constantFrom("published", "draft", "wip"),
        date: fc.string(),
        source: fc.string(),
        url: fc.string(),
        blurb: fc.string(),
        image: fc.string(),
    },
    { requiredKeys: [] }
);

const extras = fc.dictionary(fc.constantFrom(...EXTRA_KEYS), fc.oneof(fc.string(), fc.integer(), fc.boolean()));

const item = fc.tuple(knownFields, extras).map(([k, e]) => ({ ...e, ...k }));

const snapshot = fc.record({
    fresh: fc.array(item, { maxLength: 6 }),
    works: fc.array(item, { maxLength: 6 }),
    updatedAt: fc.string(),
    token: fc.string(),
    sourceText: fc.string(),
    repo: fc.string(),
});

describe("portfolio read response fields", () => {
    // Feature: daily-grind-content-pipeline, Property 18: The read response contains only known item fields
    // **Validates: Requirements 9.6, 14.2**
    it("exposes only known item and top-level keys", async () => {
        await fc.assert(
            fc.asyncProperty(snapshot, async (snap) => {
                const GET = createPortfolioHandler({ readSnapshot: async () => snap, nodeEnv: "production" });
                const res = await GET(new Request("http://localhost/api/portfolio"));
                const body = await res.json();
                expect(Object.keys(body).sort()).toEqual(["fresh", "updatedAt", "works"]);
                for (const list of [body.fresh, body.works]) {
                    for (const it of list) {
                        for (const key of Object.keys(it)) expect(ITEM_KEYS).toContain(key);
                    }
                }
            }),
            { numRuns: 100 }
        );
    });
});
