import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { fetchGithub } from "../sources/github.js";

// Feature: daily-grind-content-pipeline, Property 3: Private repositories expose only a name and a push time
// **Validates: Requirements 2.4, 2.5, 14.3**

const MIN_MS = Date.parse("2020-01-01T00:00:00Z");
const MAX_MS = Date.parse("2030-01-01T00:00:00Z");

const repoSpec = fc.record({
  isPrivate: fc.boolean(),
  secret: fc.stringMatching(/^[a-z0-9]{12,20}$/),
  pushedMs: fc.integer({ min: MIN_MS, max: MAX_MS }),
});

function buildRepos(specs) {
  return specs.map((s, i) => {
    const name = `${s.isPrivate ? "priv" : "pub"}-${i}`;
    return {
      id: i,
      name,
      full_name: `owner/${name}`,
      private: s.isPrivate,
      archived: false,
      fork: false,
      topics: [],
      pushed_at: new Date(s.pushedMs).toISOString(),
      html_url: `https://github.com/owner/${name}`,
      description: `SECRET-DESC-${s.secret} token ghp_${s.secret}`,
    };
  });
}

function makeFetch(repos, requests) {
  return async (url) => {
    requests.push(String(url));
    const u = String(url);
    const json = (body) => ({ ok: true, status: 200, json: async () => body });
    if (u.includes("/user/repos")) return json(repos);
    const m = u.match(/\/repos\/(owner\/[^/]+)\/commits/);
    if (m) {
      const repo = repos.find((r) => r.full_name === m[1]);
      return json([
        {
          commit: {
            message: `commit for ${m[1]}`,
            author: { date: repo.pushed_at },
          },
        },
      ]);
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };
}

describe("Property 3: private repositories expose only a name and a push time", () => {
  it("emits minimal items and never requests private repo details", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(repoSpec, { minLength: 1, maxLength: 12 }),
        async (specs) => {
          const repos = buildRepos(specs);
          const requests = [];
          const { items } = await fetchGithub({
            fetchImpl: makeFetch(repos, requests),
            token: "test-token",
          });

          const privateRepos = repos.filter((r) => r.private);
          const publicRepos = repos.filter((r) => !r.private);

          for (const repo of privateRepos) {
            const item = items.find((it) => it.id === `github:${repo.full_name}`);
            if (!item) continue;
            expect(Object.keys(item).sort()).toEqual(
              ["date", "id", "private", "source", "status", "title", "type"].sort(),
            );
            expect(item.title).toBe(repo.name);
            expect(item.date).toBe(new Date(repo.pushed_at).toISOString());
            for (const k of ["url", "blurb", "image", "sourceText", "description"]) {
              expect(item).not.toHaveProperty(k);
            }
          }

          // No request references a private repo.
          for (const repo of privateRepos) {
            for (const url of requests.slice(1)) {
              expect(url).not.toContain(repo.full_name);
            }
          }

          // Public repos in the selection still get a commits request.
          const commitRequests = requests.filter((u) => u.includes("/commits"));
          for (const item of items) {
            const repo = publicRepos.find((r) => item.id === `github:${r.full_name}`);
            if (repo) {
              expect(commitRequests.some((u) => u.includes(`/repos/${repo.full_name}/commits`))).toBe(true);
            }
          }

          // Serialized output leaks no private description text.
          const serialized = JSON.stringify(items);
          for (const repo of privateRepos) {
            expect(serialized).not.toContain(repo.description);
            expect(serialized).not.toContain("SECRET-DESC-");
            expect(serialized).not.toContain("ghp_");
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
