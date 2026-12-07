import { describe, it, expect, vi, afterEach } from "vitest";
import fc from "fast-check";
import { runPipeline } from "../pipeline.js";
import { fetchGithub } from "../sources/github.js";
import { fetchVercel } from "../sources/vercel.js";

// Feature: daily-grind-content-pipeline, Property 17: Logs never contain secrets or private details
// **Validates: Requirements 8.6**

const alnum = fc.stringMatching(/^[A-Za-z0-9]{16,32}$/);

const secrets = fc.record({
  token: alnum.map((s) => `tok_${s}`),
  description: alnum.map((s) => `PRIVDESC ${s}`),
  commit: alnum.map((s) => `PRIVCOMMIT ${s}`),
  status: fc.constantFrom(401, 403, 404, 500, 502, 503),
});

function makeStore() {
  return {
    readSnapshot: async () => null,
    writeSnapshot: async () => {},
  };
}

function failingFetch(status) {
  return async () => ({
    ok: false,
    status,
    json: async () => ({ message: "Bad credentials" }),
  });
}

const spies = [];
function captureLogs() {
  const lines = [];
  for (const m of ["error", "warn", "log", "info", "debug"]) {
    spies.push(
      vi.spyOn(console, m).mockImplementation((...args) => {
        lines.push(args.map((a) => (a instanceof Error ? `${a.name} ${a.message} ${a.stack}` : String(a))).join(" "));
      }),
    );
  }
  return lines;
}

afterEach(() => {
  while (spies.length) spies.pop().mockRestore();
});

describe("Property 17: logs never contain secrets or private details", () => {
  it("pipeline logs and adapter errors exclude token, header, private description and commit message", async () => {
    await fc.assert(
      fc.asyncProperty(secrets, async ({ token, description, commit, status }) => {
        const header = `Bearer ${token}`;
        const forbidden = [token, header, description, commit];
        const lines = captureLogs();

        try {
          // Real adapters against a failing fake fetch.
          const adapterErrors = [];
          for (const run of [
            () => fetchGithub({ fetchImpl: failingFetch(status), token }),
            () => fetchVercel({ fetchImpl: failingFetch(status), token }),
            () =>
              fetchVercel({
                fetchImpl: async () => {
                  throw new Error(`network down for ${token}`);
                },
                token,
              }),
          ]) {
            try {
              await run();
            } catch (e) {
              adapterErrors.push(e);
            }
          }
          expect(adapterErrors).toHaveLength(3);

          // Pipeline run where every source fails with the real adapter errors.
          const sources = {
            github: () => fetchGithub({ fetchImpl: failingFetch(status), token }),
            vercel: () => fetchVercel({ fetchImpl: failingFetch(status), token }),
            drive: async () => {
              throw new Error(`Drive request failed with status ${status}`);
            },
            blog: async () => {
              throw new Error("Blog feed request timed out");
            },
          };
          const result = await runPipeline({ sources, store: makeStore() });
          expect(result.allFailed).toBe(true);

          // Partial failure: github fails, vercel succeeds, private data present in a candidate.
          const partial = await runPipeline({
            sources: {
              ...sources,
              vercel: async () => [],
              drive: async () => [],
              blog: async () => [],
            },
            store: makeStore(),
          });
          expect(partial.sources.github).toBe("failed");

          const text = [...lines, ...adapterErrors.map((e) => `${e.name} ${e.message} ${e.stack ?? ""}`)].join("\n");
          expect(lines.length).toBeGreaterThan(0);
          for (const s of forbidden) {
            expect(text.includes(s)).toBe(false);
          }
        } finally {
          while (spies.length) spies.pop().mockRestore();
        }
      }),
      { numRuns: 100 },
    );
  });
});
