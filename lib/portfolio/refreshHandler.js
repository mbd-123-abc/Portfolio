import { isAuthorized } from "./auth.js";

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

/**
 * deps:
 *  - getSecret(): string | undefined
 *  - buildDeps(): pipeline deps (adapters are created here, only after auth)
 *  - runPipeline(deps, { dryRun })
 */
export function createRefreshHandler({ getSecret, buildDeps, runPipeline }) {
  return async function handler(request) {
    const secret = getSecret();
    if (typeof secret !== "string" || secret.length === 0) {
      return json({ error: "Server is not configured." }, 500);
    }
    if (!isAuthorized(request.headers.get("authorization"), secret)) {
      return json({ error: "Unauthorized." }, 401);
    }

    const dryRun = new URL(request.url).searchParams.get("dryRun") === "1";

    try {
      const result = await runPipeline(buildDeps(), { dryRun });
      if (result.allFailed) {
        return json({ error: "All sources failed.", sources: result.sources }, 502);
      }
      const body = {
        dryRun,
        sources: result.sources,
        updatedAt: result.snapshot.updatedAt,
      };
      if (dryRun) {
        body.fresh = result.snapshot.fresh;
        body.works = result.snapshot.works;
      }
      return json(body, 200);
    } catch (error) {
      if (error?.name === "StoreWriteError") {
        return json({ error: "Unable to save the portfolio snapshot." }, 500);
      }
      console.error("Refresh failed unexpectedly.");
      return json({ error: "Refresh failed." }, 500);
    }
  };
}
