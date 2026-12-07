import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { mapProjects } from "../sources/vercel.js";

// Feature: daily-grind-content-pipeline, Property 5: Vercel projects map to finished code items
// **Validates: Requirements 3.2, 3.3, 3.4**

const host = fc
  .stringMatching(/^[a-z][a-z0-9]{2,10}$/)
  .map((s) => `${s}.vercel.app`);

const production = fc.record({
  readyState: fc.constantFrom("READY", "ERROR", "BUILDING", "CANCELED", "QUEUED"),
  createdAt: fc.integer({ min: 0, max: 4102444800000 }),
  url: host,
  alias: fc.option(fc.array(host, { maxLength: 2 }), { nil: undefined }),
});

const targets = fc.oneof(
  fc.constant(undefined),
  fc.constant({}),
  fc.record({ production }),
);

const projectsArb = fc
  .array(
    fc.record({
      name: fc.stringMatching(/^[A-Za-z][A-Za-z0-9-]{0,15}$/),
      targets,
    }),
    { maxLength: 15 },
  )
  .map((list) =>
    list.map((p, i) => {
      const project = { id: `prj_${i}`, name: p.name };
      if (p.targets !== undefined) project.targets = p.targets;
      return project;
    }),
  );

describe("Property 5: Vercel projects map to finished code items", () => {
  it("maps exactly the READY-production projects to finished code candidates", () => {
    fc.assert(
      fc.property(projectsArb, (projects) => {
        const result = mapProjects(projects);
        const ready = projects.filter(
          (p) => p.targets?.production?.readyState === "READY",
        );
        expect(result).toHaveLength(ready.length);
        ready.forEach((p) => {
          const matches = result.filter((c) => c.id === `vercel:${p.id}`);
          expect(matches).toHaveLength(1);
          const c = matches[0];
          expect(c.status).toBe("finished");
          expect(c.type).toBe("code");
          expect(c.title).toBe(p.name);
          expect(c.date).toBe(
            new Date(p.targets.production.createdAt).toISOString(),
          );
          expect(c.url.startsWith("https://")).toBe(true);
        });
      }),
      { numRuns: 100 },
    );
  });
});
