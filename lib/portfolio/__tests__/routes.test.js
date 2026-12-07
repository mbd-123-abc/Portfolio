import { describe, it, expect, vi, afterEach } from "vitest";
import { createRefreshHandler } from "../refreshHandler.js";
import { createPortfolioHandler } from "../portfolioHandler.js";

const SECRET = "test-secret";

function refreshRequest(query = "") {
  return new Request(`http://localhost/api/refresh${query}`, {
    method: "POST",
    headers: { authorization: `Bearer ${SECRET}` },
  });
}

function portfolioRequest(query = "") {
  return new Request(`http://localhost/api/portfolio${query}`);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("refresh route", () => {
  it("returns 500 when no secret is configured and builds no deps", async () => {
    const buildDeps = vi.fn();
    const runPipeline = vi.fn();
    const handler = createRefreshHandler({
      getSecret: () => undefined,
      buildDeps,
      runPipeline,
    });
    const res = await handler(refreshRequest());
    expect(res.status).toBe(500);
    expect(buildDeps).not.toHaveBeenCalled();
    expect(runPipeline).not.toHaveBeenCalled();
  });

  it("returns 200 with per-source ok/failed results", async () => {
    const sources = [
      { source: "github", status: "ok" },
      { source: "drive", status: "failed" },
    ];
    const handler = createRefreshHandler({
      getSecret: () => SECRET,
      buildDeps: () => ({}),
      runPipeline: async () => ({
        allFailed: false,
        sources,
        snapshot: { updatedAt: "2025-01-01T00:00:00.000Z", fresh: [{ id: "a" }], works: [] },
      }),
    });
    const res = await handler(refreshRequest());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.sources).toEqual(sources);
    expect(body.dryRun).toBe(false);
    expect(body.updatedAt).toBe("2025-01-01T00:00:00.000Z");
    expect(body.fresh).toBeUndefined();
    expect(body.works).toBeUndefined();
  });

  it("returns fresh and works arrays on a dry run", async () => {
    const runPipeline = vi.fn(async () => ({
      allFailed: false,
      sources: [{ source: "github", status: "ok" }],
      snapshot: { updatedAt: "t", fresh: [{ id: "f" }], works: [{ id: "w" }] },
    }));
    const handler = createRefreshHandler({
      getSecret: () => SECRET,
      buildDeps: () => ({}),
      runPipeline,
    });
    const res = await handler(refreshRequest("?dryRun=1"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.dryRun).toBe(true);
    expect(body.fresh).toEqual([{ id: "f" }]);
    expect(body.works).toEqual([{ id: "w" }]);
    expect(runPipeline.mock.calls[0][1]).toEqual({ dryRun: true });
  });

  it("returns 502 when all sources fail", async () => {
    const handler = createRefreshHandler({
      getSecret: () => SECRET,
      buildDeps: () => ({}),
      runPipeline: async () => ({
        allFailed: true,
        sources: [{ source: "github", status: "failed" }],
      }),
    });
    const res = await handler(refreshRequest());
    expect(res.status).toBe(502);
  });

  it("returns 500 with a generic message on StoreWriteError", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const err = new Error("kv token abc123 rejected");
    err.name = "StoreWriteError";
    const handler = createRefreshHandler({
      getSecret: () => SECRET,
      buildDeps: () => ({}),
      runPipeline: async () => {
        throw err;
      },
    });
    const res = await handler(refreshRequest());
    expect(res.status).toBe(500);
    const text = await res.text();
    expect(text).not.toContain("abc123");
    expect(JSON.parse(text).error).toBe("Unable to save the portfolio snapshot.");
  });
});

describe("portfolio route", () => {
  it("returns 200 with empty arrays and null updatedAt for an empty store", async () => {
    const handler = createPortfolioHandler({
      readSnapshot: async () => null,
      nodeEnv: "production",
    });
    const res = await handler(portfolioRequest());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ fresh: [], works: [], updatedAt: null });
  });

  it("returns 200 with a stored snapshot", async () => {
    const snapshot = {
      fresh: [{ id: "1", title: "T", type: "code", status: "finished", date: "d", source: "github" }],
      works: [{ id: "2", title: "W", status: "wip", date: "d" }],
      updatedAt: "2025-02-02T00:00:00.000Z",
    };
    const handler = createPortfolioHandler({
      readSnapshot: async () => snapshot,
      nodeEnv: "production",
    });
    const res = await handler(portfolioRequest());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(snapshot);
  });

  it("returns 500 with a generic message on KV read error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const handler = createPortfolioHandler({
      readSnapshot: async () => {
        throw new Error("secret-connection-string failure");
      },
      nodeEnv: "production",
    });
    const res = await handler(portfolioRequest());
    expect(res.status).toBe(500);
    const text = await res.text();
    expect(text).not.toContain("secret-connection-string");
    expect(JSON.parse(text).error).toBe("Unable to load the portfolio right now.");
  });

  describe("samples in development", () => {
    const readSnapshot = vi.fn(async () => {
      throw new Error("store must not be read for samples");
    });
    const handler = createPortfolioHandler({ readSnapshot, nodeEnv: "development" });

    it("full gives 3 fresh and 3 works", async () => {
      const body = await (await handler(portfolioRequest("?sample=full"))).json();
      expect(body.fresh).toHaveLength(3);
      expect(body.works).toHaveLength(3);
    });

    it("partial gives 1 fresh and 2 works", async () => {
      const body = await (await handler(portfolioRequest("?sample=partial"))).json();
      expect(body.fresh).toHaveLength(1);
      expect(body.works).toHaveLength(2);
    });

    it("empty gives none", async () => {
      const body = await (await handler(portfolioRequest("?sample=empty"))).json();
      expect(body.fresh).toEqual([]);
      expect(body.works).toEqual([]);
    });

    it("full sample contains the edge items", async () => {
      const { fresh, works } = await (await handler(portfolioRequest("?sample=full"))).json();
      expect(fresh.some((i) => i.status === "finished" && !i.image)).toBe(true);
      expect(fresh.some((i) => i.blurb && i.blurb.length === 120)).toBe(true);
      expect(Math.max(...fresh.map((i) => i.title.length))).toBeGreaterThan(80);
      expect(works.some((i) => i.status === "wip" && !i.url)).toBe(true);
      expect(
        works.some((i) => i.title && i.date && !i.url && !i.blurb && !i.image)
      ).toBe(true);
    });

    it("never reads or writes any store", async () => {
      const writeSnapshot = vi.fn();
      const h = createPortfolioHandler({ readSnapshot, nodeEnv: "development", writeSnapshot });
      for (const kind of ["full", "partial", "empty"]) {
        const res = await h(portfolioRequest(`?sample=${kind}`));
        expect(res.status).toBe(200);
      }
      expect(readSnapshot).not.toHaveBeenCalled();
      expect(writeSnapshot).not.toHaveBeenCalled();
    });

    it("ignores sample param outside development", async () => {
      const read = vi.fn(async () => null);
      const h = createPortfolioHandler({ readSnapshot: read, nodeEnv: "production" });
      const body = await (await h(portfolioRequest("?sample=full"))).json();
      expect(read).toHaveBeenCalled();
      expect(body).toEqual({ fresh: [], works: [], updatedAt: null });
    });
  });
});
