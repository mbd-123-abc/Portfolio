import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { mapRepos, selectRepos } from "../sources/github.js";

// Feature: daily-grind-content-pipeline, Property 2: GitHub candidates are the five newest eligible repositories, mapped correctly
// **Validates: Requirements 2.2, 2.3, 2.7**

const MIN_MS = Date.parse("2015-01-01T00:00:00Z");
const MAX_MS = Date.parse("2030-01-01T00:00:00Z");

const topicArb = fc.array(fc.constantFrom("hide", "react", "nextjs", "ml", "cli"), {
  maxLength: 4,
});

const repoArb = fc.record({
  archived: fc.boolean(),
  fork: fc.boolean(),
  private: fc.boolean(),
  topics: topicArb,
});

const lineArb = fc.stringMatching(/^[A-Za-z0-9][A-Za-z0-9 .,:-]{0,80}[A-Za-z0-9]$/);
const messageArb = fc
  .tuple(lineArb, fc.array(fc.string({ maxLength: 40 }), { maxLength: 3 }), fc.constantFrom("\n", "\r\n"))
  .map(([first, rest, sep]) => [first, ...rest].join(sep));

const commitArb = fc.record({
  message: messageArb,
  date: fc.integer({ min: MIN_MS, max: MAX_MS }),
});

// Unique pushed_at timestamps avoid ambiguity in tie ordering.
const scenarioArb = fc
  .uniqueArray(fc.integer({ min: MIN_MS, max: MAX_MS }), { minLength: 0, maxLength: 20 })
  .chain((stamps) =>
    fc.tuple(
      fc.tuple(...stamps.map(() => repoArb)),
      fc.tuple(...stamps.map(() => commitArb)),
    ).map(([flags, commits]) => ({
      repos: flags.map((f, i) => ({
        ...f,
        name: `repo-${i}`,
        full_name: `me/repo-${i}`,
        html_url: `https://github.com/me/repo-${i}`,
        pushed_at: new Date(stamps[i]).toISOString(),
      })),
      commits,
    })),
  );

describe("Property 2: GitHub candidates are the five newest eligible repositories, mapped correctly", () => {
  it("selects the first five eligible repos by pushed_at desc and maps fields", () => {
    fc.assert(
      fc.property(scenarioArb, ({ repos, commits }) => {
        const commitsByFullName = {};
        repos.forEach((r, i) => {
          commitsByFullName[r.full_name] = {
            commit: {
              message: commits[i].message,
              author: { date: new Date(commits[i].date).toISOString() },
            },
          };
        });

        const expected = repos
          .filter((r) => !r.archived && !r.fork && !r.topics.includes("hide"))
          .sort((a, b) => Date.parse(b.pushed_at) - Date.parse(a.pushed_at))
          .slice(0, 5);

        expect(selectRepos(repos).map((r) => r.name)).toEqual(expected.map((r) => r.name));

        const { items } = mapRepos(repos, commitsByFullName);
        expect(items.map((i) => i.title)).toEqual(expected.map((r) => r.name));

        items.forEach((item, idx) => {
          const repo = expected[idx];
          expect(item.status).toBe("wip");
          expect(item.type).toBe("code");
          if (!repo.private) {
            const idxAll = repos.indexOf(repo);
            const c = commits[idxAll];
            expect(item.title).toBe(repo.name);
            expect(item.url).toBe(repo.html_url);
            expect(item.blurb).toBe(c.message.split(/\r?\n/)[0].trim());
            expect(item.date).toBe(new Date(c.date).toISOString());
          }
        });
      }),
      { numRuns: 100 },
    );
  });
});
