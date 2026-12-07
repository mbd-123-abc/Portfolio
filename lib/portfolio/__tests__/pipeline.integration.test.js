import { describe, it, expect, beforeEach, vi } from "vitest";

const mem = vi.hoisted(() => ({
  data: new Map(),
  failSetFor: null,
  kv: null,
}));

vi.mock("@vercel/kv", () => {
  const kv = {
    get: vi.fn(async (key) => (mem.data.has(key) ? structuredClone(mem.data.get(key)) : null)),
    set: vi.fn(async (key, value) => {
      if (mem.failSetFor === key) throw new Error("kv down");
      mem.data.set(key, structuredClone(value));
    }),
  };
  mem.kv = kv;
  return { kv };
});

import { runPipeline } from "../pipeline.js";
import * as store from "../store.js";

const SNAP = "portfolio_pipeline";

const previousSnapshot = {
  fresh: [{ id: "old:1", title: "Old", type: "writing", status: "finished", source: "blog", date: "2020-01-01" }],
  works: [],
  updatedAt: "2020-01-02T00:00:00.000Z",
};

const ghItem = {
  id: "github:app",
  title: "app",
  type: "code",
  status: "finished",
  source: "github",
  date: "2024-05-01T00:00:00Z",
  url: "https://github.com/me/app",
  sourceText: "A tiny app that does things",
};

const blogItem = {
  id: "blog:https://spundhann.com/blogs/x/post",
  title: "Post",
  type: "blog",
  status: "finished",
  source: "blog",
  date: "2024-06-01T00:00:00Z",
  url: "https://spundhann.com/blogs/x/post",
  sourceText: "A short post about things",
};
function makeSources(overrides = {}) {
  return {
    github: async () => [ghItem],
    vercel: async () => [],
    drive: async () => [],
    blog: async () => [],
    ...overrides,
  };
}

const fail = (msg) => async () => {
  throw new Error(msg);
};

beforeEach(() => {
  mem.data.clear();
  mem.failSetFor = null;
  mem.kv.get.mockClear();
  mem.kv.set.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

const deps = (sources) => ({
  sources,
  store,
  now: () => new Date("2025-01-01T00:00:00.000Z"),
});

describe("runPipeline integration", () => {
  it("normal run writes the snapshot under its key", async () => {
    const result = await runPipeline(deps(makeSources({ blog: async () => [blogItem] })));
    expect(result.wrote).toBe(true);
    expect(result.allFailed).toBe(false);
    const snap = mem.data.get(SNAP);
    expect(snap).toBeDefined();
    expect(Array.isArray(snap.fresh)).toBe(true);
    expect(Array.isArray(snap.works)).toBe(true);
    expect(snap.updatedAt).toBe("2025-01-01T00:00:00.000Z");
    expect(snap.fresh.map((i) => i.id)).toContain("github:app");
    const post = snap.fresh.find((i) => i.id === blogItem.id);
    expect(post.blurb).toBe("A short post about things");
    expect(post.sourceText).toBeUndefined();
    // Only commit messages and blog excerpts become blurbs.
    expect(snap.fresh.find((i) => i.id === "github:app").blurb).toBeUndefined();
    expect(mem.data.has("portfolio_blurbs_cache")).toBe(false);
  });
  it("all sources failing returns allFailed and leaves the store untouched", async () => {
    mem.data.set(SNAP, previousSnapshot);
    const sources = { github: fail("a"), vercel: fail("b"), drive: fail("c"), blog: fail("d") };
    const result = await runPipeline(deps(sources));
    expect(result.allFailed).toBe(true);
    expect(result.wrote).toBe(false);
    expect(mem.kv.set).not.toHaveBeenCalled();
    expect(await store.readSnapshot()).toEqual(previousSnapshot);
  });

  it("store write failure throws StoreWriteError and keeps previous snapshot", async () => {
    mem.data.set(SNAP, previousSnapshot);
    mem.failSetFor = SNAP;
    await expect(runPipeline(deps(makeSources()))).rejects.toMatchObject({
      name: "StoreWriteError",
    });
    expect(await store.readSnapshot()).toEqual(previousSnapshot);
  });

  it("blog items get a cleaned one-sentence excerpt blurb, Vercel items none, and no blurb has dashes", async () => {
    const longBlog = {
      ...blogItem,
      id: "blog:https://spundhann.com/blogs/x/long",
      date: "2024-06-02T00:00:00Z",
      sourceText: "A **bold** start \u2014 with dashes \u2013 inside. A second sentence that must go.",
    };
    const vercelItem = {
      id: "vercel:site",
      title: "site",
      type: "code",
      status: "finished",
      source: "vercel",
      date: "2024-06-03T00:00:00Z",
      url: "https://site.vercel.app",
      sourceText: "should never become a blurb",
    };
    const wipGh = {
      id: "github:wip",
      title: "wip",
      type: "code",
      status: "wip",
      source: "github",
      date: "2024-06-01T00:00:00Z",
      url: "https://github.com/me/wip",
      blurb: "Fix \u2014 the thing. And more",
    };
    const result = await runPipeline(
      deps(makeSources({ github: async () => [wipGh], vercel: async () => [vercelItem], blog: async () => [blogItem, longBlog] })),
    );
    const all = [...result.snapshot.fresh, ...result.snapshot.works];
    expect(all.find((i) => i.id === longBlog.id).blurb).toBe("A bold start, with dashes, inside.");
    expect(all.find((i) => i.id === blogItem.id).blurb).toBe("A short post about things");
    expect(all.find((i) => i.id === "vercel:site").blurb).toBeUndefined();
    expect(all.find((i) => i.id === "github:wip").blurb).toBe("Fix, the thing.");
    for (const i of all) {
      if (i.blurb) {
        expect(i.blurb).not.toMatch(/[\u2013\u2014]/);
        expect(i.blurb.length).toBeLessThanOrEqual(120);
      }
      expect(i.sourceText).toBeUndefined();
    }
  });
  it("GitHub failing omits Vercel candidates linked to a repository", async () => {
    const vercelItems = [
      {
        id: "vercel:linked",
        title: "linked",
        type: "code",
        status: "finished",
        source: "vercel",
        date: "2024-06-01T00:00:00Z",
        url: "https://linked.vercel.app",
        repo: "linked",
        repoFullName: "me/linked",
      },
      {
        id: "vercel:plain",
        title: "plain",
        type: "code",
        status: "finished",
        source: "vercel",
        date: "2024-06-02T00:00:00Z",
        url: "https://plain.vercel.app",
      },
    ];
    const result = await runPipeline(
      deps(makeSources({ github: fail("gh"), vercel: async () => vercelItems }))
    );
    expect(result.sources.github).toBe("failed");
    const ids = [...result.snapshot.fresh, ...result.snapshot.works].map((i) => i.id);
    expect(ids).toContain("vercel:plain");
    expect(ids).not.toContain("vercel:linked");
  });
});
