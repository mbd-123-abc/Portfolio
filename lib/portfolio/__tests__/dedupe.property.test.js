import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { buildSnapshot } from "../rank.js";

// Feature: daily-grind-content-pipeline, Property 6: A deployed repository appears once, as the Vercel item
// **Validates: Requirements 3.5, 6.3**

const repoName = fc.stringMatching(/^[a-zA-Z][a-zA-Z0-9-]{0,8}$/);
const idArb = fc.constantFrom("a", "b", "c", "d", "e", "f");
const dateArb = fc.date({ min: new Date("2000-01-01"), max: new Date("2050-01-01"), noInvalidDate: true }).map((d) => d.toISOString());

const candidateArb = fc.oneof(
  fc.record({
    id: idArb,
    title: repoName,
    type: fc.constant("code"),
    status: fc.constantFrom("finished", "wip"),
    source: fc.constant("github"),
    date: dateArb,
  }),
  fc.record({
    id: idArb,
    title: repoName,
    repo: repoName,
    type: fc.constant("code"),
    status: fc.constant("finished"),
    source: fc.constant("vercel"),
    date: dateArb,
  })
);

const swapCase = (s) => s.split("").map((ch, i) => (i % 2 ? ch.toUpperCase() : ch.toLowerCase())).join("");

function ids(snapshot) {
  return [...snapshot.fresh, ...snapshot.works].map((i) => i.id);
}

describe("Property 6: deployed repo appears once, as the Vercel item", () => {
  it("drops the GitHub item and keeps the Vercel item when both share a repo name", () => {
    fc.assert(
      fc.property(fc.array(candidateArb, { maxLength: 12 }), repoName, fc.boolean(), (others, name, flip) => {
        const vercel = {
          id: "vercel:target",
          title: "Deployed",
          repo: name,
          type: "code",
          status: "finished",
          source: "vercel",
          date: "2100-01-01T00:00:00.000Z",
        };
        const github = {
          id: "github:target",
          title: flip ? swapCase(name) : name.toUpperCase(),
          type: "code",
          status: "finished",
          source: "github",
          date: "2100-06-01T00:00:00.000Z",
        };
        const out = buildSnapshot([...others, github, vercel]);
        const all = [...out.fresh, ...out.works];
        expect(all.some((i) => i.id === "vercel:target")).toBe(true);
        expect(all.some((i) => i.id === "github:target")).toBe(false);
        expect(
          all.some((i) => i.source === "github" && i.title.toLowerCase() === name.toLowerCase())
        ).toBe(false);
      }),
      { numRuns: 100 }
    );
  });

  it("never returns duplicate ids, even for repeated input ids", () => {
    fc.assert(
      fc.property(fc.array(candidateArb, { maxLength: 20 }), (list) => {
        const out = ids(buildSnapshot(list));
        expect(new Set(out).size).toBe(out.length);
      }),
      { numRuns: 100 }
    );
  });
});
