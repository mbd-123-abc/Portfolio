import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { buildSnapshot } from "../rank.js";
// Feature: daily-grind-content-pipeline, Property 4: A private repository never reaches Fresh off the Press
// **Validates: Requirements 2.6, 3.6**
const repoName = fc.constantFrom("alpha", "Beta", "GAMMA", "delta", "Eps", "zeta");
const dateArb = fc
  .date({ min: new Date("2000-01-01"), max: new Date("2050-01-01"), noInvalidDate: true })
  .map((d) => d.toISOString());
const status = fc.constantFrom("finished", "wip");

// Unique ids per candidate so output items can be traced back to their source.
const candidatesArb = fc
  .array(
    fc.oneof(
      fc.record({
        source: fc.constant("vercel"),
        repo: repoName,
        status,
        date: fc.option(dateArb, { nil: undefined }),
        url: fc.constant("https://example.com"),
        blurb: fc.constant("blurb"),
        image: fc.constant("https://example.com/i.png"),
      }),
      fc.record({
        source: fc.constant("github"),
        title: repoName,
        status,
        date: fc.option(dateArb, { nil: undefined }),
        url: fc.constant("https://github.com/x/y"),
      })
    ),
    { maxLength: 20 }
  )
  .map((arr) =>
    arr.map((c, i) => ({
      ...c,
      id: `${c.source === "vercel" ? "vercel" : "github"}:${c.source === "vercel" ? c.repo : c.title}:${i}`,
      title: c.title ?? c.repo,
      type: "code",
    }))
  );

const privArb = fc
  .tuple(
    fc.array(repoName.chain((n) => fc.constantFrom(n, n.toLowerCase(), n.toUpperCase())), { maxLength: 6 }),
    fc.boolean()
  )
  .map(([names, asSet]) => (asSet ? new Set(names) : names));

describe("Feature: daily-grind-content-pipeline, Property 4: A private repository never reaches Fresh off the Press", () => {
  it("never puts private-repo items in fresh; private Vercel projects are name-only in works", () => {
    fc.assert(
      fc.property(candidatesArb, privArb, (candidates, privateRepos) => {
        const priv = new Set([...privateRepos].map((n) => n.toLowerCase()));
        const { fresh, works } = buildSnapshot(candidates, { privateRepos });

        const forbiddenIds = new Set(
          candidates
            .filter(
              (c) =>
                (c.source === "vercel" && priv.has(c.repo.toLowerCase())) ||
                (c.source === "github" && priv.has(c.title.toLowerCase()))
            )
            .map((c) => c.id)
        );
        for (const item of fresh) {
          expect(forbiddenIds.has(item.id)).toBe(false);
          expect(priv.has(String(item.title).toLowerCase())).toBe(false);
        }

        // Vercel items for private repos: only as name-only entries in works.
        const privVercel = new Set(
          candidates
            .filter((c) => c.source === "vercel" && priv.has(c.repo.toLowerCase()))
            .map((c) => c.repo.toLowerCase())
        );
        const vercelIds = new Set(candidates.filter((c) => c.source === "vercel").map((c) => c.id));
        for (const item of [...fresh, ...works]) {
          expect(vercelIds.has(item.id) && privVercel.has(String(item.title).toLowerCase())).toBe(false);
          if (privVercel.has(String(item.title).toLowerCase())) {
            expect(item.status).toBe("wip");
            if (item.id === `github:${item.title}`) {
              expect(item.url).toBeUndefined();
              expect(item.blurb).toBeUndefined();
              expect(item.image).toBeUndefined();
            }
          }
        }
      }),
      { numRuns: 200 }
    );
  });
});
