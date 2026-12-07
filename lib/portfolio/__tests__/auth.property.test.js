import { describe, it, expect, vi } from "vitest";
import fc from "fast-check";
import { isAuthorized } from "../auth.js";
import { createRefreshHandler } from "../refreshHandler.js";

// Feature: daily-grind-content-pipeline, Property 1: Authorization accepts exactly the matching bearer secret
// **Validates: Requirements 1.2, 1.3, 15.11**

const secretArb = fc.string({ minLength: 1, maxLength: 40 });

// Header values: arbitrary, matching, and near-misses of the correct header.
function headerArb(secret) {
  return fc.oneof(
    fc.constant(undefined),
    fc.constant(null),
    fc.string({ maxLength: 60 }),
    fc.constant(`Bearer ${secret}`),
    fc.constant(`bearer ${secret}`),
    fc.constant(`BEARER ${secret}`),
    fc.constant(secret),
    fc.constant(`Bearer  ${secret}`),
    fc.constant(`Bearer ${secret} `),
    fc.constant(` Bearer ${secret}`),
    fc.constant(`Bearer\t${secret}`),
    fc.constant(`Bearer ${secret.slice(0, -1)}`),
    fc.constant(`Bearer ${secret}x`),
    fc.constant(`Bearer ${secret.toUpperCase()}`),
    fc.constant("Bearer ")
  );
}

const cfg = { numRuns: 200 };

describe("Property 1: Authorization accepts exactly the matching bearer secret", () => {
  it("isAuthorized(h, s) iff s non-empty and h === 'Bearer ' + s", () => {
    fc.assert(
      fc.property(
        fc.oneof(secretArb, fc.constant(""), fc.constant(undefined)).chain((s) =>
          headerArb(typeof s === "string" ? s : "x").map((h) => [h, s])
        ),
        ([h, s]) => {
          const expected = typeof s === "string" && s.length > 0 && h === `Bearer ${s}`;
          expect(isAuthorized(h, s)).toBe(expected);
        }
      ),
      cfg
    );
  });

  it("unauthorized requests never touch buildDeps/runPipeline and get 401 (500 when unset)", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(secretArb, fc.constant(""), fc.constant(undefined)),
        fc.boolean(),
        fc.boolean(),
        fc.string({ maxLength: 60 }),
        async (secret, dryRun, useHeader, rawHeader) => {
          const configured = typeof secret === "string" && secret.length > 0;
          // Build an unauthorized header (never equal to the correct one).
          let header = useHeader ? rawHeader : undefined;
          if (configured && header === `Bearer ${secret}`) header = undefined;
          // Headers rejects some characters; skip values it can't carry.
          const headers = new Headers();
          if (header !== undefined) {
            try {
              headers.set("authorization", header);
            } catch {
              return;
            }
          }
          const sent = headers.get("authorization");
          if (configured && sent === `Bearer ${secret}`) return;

          const buildDeps = vi.fn(() => ({}));
          const runPipeline = vi.fn();
          const handler = createRefreshHandler({
            getSecret: () => secret,
            buildDeps,
            runPipeline,
          });
          const url = `http://localhost/api/refresh${dryRun ? "?dryRun=1" : ""}`;
          const res = await handler(new Request(url, { headers }));
          expect(res.status).toBe(configured ? 401 : 500);
          expect(buildDeps).not.toHaveBeenCalled();
          expect(runPipeline).not.toHaveBeenCalled();
        }
      ),
      cfg
    );
  });
});
