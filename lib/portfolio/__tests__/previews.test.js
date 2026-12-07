import { describe, it, expect, vi } from "vitest";
import { mapRepos } from "../sources/github.js";
import { mapDriveFiles } from "../sources/drive.js";
import { runPipeline } from "../pipeline.js";
import { safeImageSrc } from "../sanitize.js";
import { parsePortfolioResponse } from "../parse.js";
import { createPreviewHandler } from "../previewHandler.js";
import { extractPreviewImage, screenshotUrl } from "../sources/preview.js";

const FILE_ID = "1AbCdEfGhIjKlMnOp";
const WIP_ID = "9ZyXwVuTsRqPoNmLk";

describe("GitHub previews and private marker", () => {
  const repos = [
    { name: "pub", full_name: "me/pub", private: false, html_url: "https://github.com/me/pub", pushed_at: "2025-01-02T00:00:00Z" },
    { name: "priv", full_name: "me/priv", private: true, html_url: "https://github.com/me/priv", pushed_at: "2025-01-01T00:00:00Z" },
  ];
  it("gives public repos the opengraph image and private repos none plus private: true", () => {
    const { items } = mapRepos(repos, {});
    const pub = items.find((i) => i.title === "pub");
    const priv = items.find((i) => i.title === "priv");
    expect(pub.image).toBe("https://opengraph.githubassets.com/1/me/pub");
    expect(pub.private).toBeUndefined();
    expect(priv.image).toBeUndefined();
    expect(priv.url).toBeUndefined();
    expect(priv.private).toBe(true);
  });
});

describe("Drive previews and private marker", () => {
  const wip = [{ id: WIP_ID, name: "Secret", modifiedTime: "2025-01-01T00:00:00Z", webViewLink: "https://docs.google.com/x", thumbnailLink: "https://lh3.googleusercontent.com/t=s220" }];
  const done = [{ id: FILE_ID, name: "Done", modifiedTime: "2025-01-02T00:00:00Z", webViewLink: "https://docs.google.com/y", thumbnailLink: "https://lh3.googleusercontent.com/t2=s220" }];
  it("marks WIP docs private with no url or image, and never finished docs", () => {
    const items = mapDriveFiles(wip, done);
    const w = items.find((i) => i.status === "wip");
    const f = items.find((i) => i.status === "finished");
    expect(w.private).toBe(true);
    expect(w.image).toBeUndefined();
    expect(w.url).toBeUndefined();
    expect(w.thumbnailLink).toBeUndefined();
    expect(f.private).toBeUndefined();
    expect(f.thumbnailLink).toBe("https://lh3.googleusercontent.com/t2=s220");
  });
});

describe("preview extraction", () => {
  it("resolves a relative og:image and rejects http", () => {
    expect(extractPreviewImage('<meta property="og:image" content="/og.png">', "https://a.vercel.app/x")).toBe("https://a.vercel.app/og.png");
    expect(extractPreviewImage('<meta property="og:image" content="http://a.com/og.png">', "https://a.vercel.app/")).toBeUndefined();
    expect(extractPreviewImage('<meta name="twitter:image" content="https://a.com/t.png">', "https://a.vercel.app/")).toBe("https://a.com/t.png");
  });
  it("builds the screenshot fallback url", () => {
    expect(screenshotUrl("https://a.vercel.app")).toBe("https://image.thum.io/get/width/600/https://a.vercel.app");
  });
});

describe("safeImageSrc", () => {
  it("accepts https urls and the preview path", () => {
    expect(safeImageSrc("https://example.com/a.png")).toBe("https://example.com/a.png");
    expect(safeImageSrc("/api/preview/abc_DEF-123")).toBe("/api/preview/abc_DEF-123");
  });
  it("rejects everything else", () => {
    for (const v of [
      "http://example.com/a.png",
      "javascript:alert(1)",
      "data:image/png;base64,AAAA",
      "/other/path.png",
      "/api/preview/",
      "/api/preview/a/b",
      "/api/preview/a?x=1",
      "//example.com/a.png",
      "",
      undefined,
      42,
    ]) {
      expect(safeImageSrc(v)).toBeUndefined();
    }
  });
  it("parse keeps preview paths and private only when boolean true", () => {
    const { fresh } = parsePortfolioResponse({
      fresh: [
        { title: "a", image: "/api/preview/abcdefghij", private: true },
        { title: "b", image: "/etc/passwd", private: "yes" },
      ],
      works: [],
    });
    expect(fresh[0]).toMatchObject({ image: "/api/preview/abcdefghij", private: true });
    expect(fresh[1].image).toBeUndefined();
    expect(fresh[1].private).toBeUndefined();
  });
});

function makeDeps({ vercel = [], drive = [], github = [], repoIndex = {} } = {}) {
  const writePreview = vi.fn(async () => {});
  const fetchVercelPreview = vi.fn(async (url) => `https://img.example.com/${encodeURIComponent(url)}.png`);
  const fetchDrivePreview = vi.fn(async () => ({ contentType: "image/png", base64: "AAAA" }));
  const deps = {
    sources: {
      github: async () => ({ items: github, repoIndex }),
      vercel: async () => vercel,
      drive: async () => drive,
      blog: async () => [],
    },
    store: {
      readSnapshot: async () => null,
      writeSnapshot: async () => {},
      writePreview,
    },
    fetchVercelPreview,
    fetchDrivePreview,
    now: () => new Date("2025-01-01T00:00:00Z"),
  };
  return { deps, writePreview, fetchVercelPreview, fetchDrivePreview };
}

const vItem = (name, extra = {}) => ({
  id: `vercel:${name}`,
  title: name,
  type: "code",
  status: "finished",
  date: "2024-05-01T00:00:00Z",
  source: "vercel",
  repo: name,
  repoFullName: `me/${name}`,
  url: `https://${name}.vercel.app`,
  ...extra,
});
const dItem = (id, status, extra = {}) => ({
  id: `drive:${id}`,
  title: id,
  type: "writing",
  status,
  source: "drive",
  date: "2024-06-01T00:00:00Z",
  ...extra,
});

describe("pipeline previews", () => {
  const repoIndex = {
    pub: { private: false, full_name: "me/pub" },
    priv: { private: true, full_name: "me/priv" },
  };
  it("fetches previews only for eligible items in the final six", async () => {
    const { deps, writePreview, fetchVercelPreview, fetchDrivePreview } = makeDeps({
      vercel: [vItem("pub"), vItem("priv"), vItem("unknown")],
      drive: [
        dItem(FILE_ID, "finished", { url: "https://docs.google.com/y", thumbnailLink: "https://lh3.googleusercontent.com/t=s220" }),
        dItem(WIP_ID, "wip", { private: true }),
      ],
      repoIndex,
    });
    const r = await runPipeline(deps);
    expect(fetchVercelPreview.mock.calls.map((c) => c[0])).toEqual(["https://pub.vercel.app"]);
    expect(fetchDrivePreview).toHaveBeenCalledTimes(1);
    expect(writePreview).toHaveBeenCalledWith(FILE_ID, { contentType: "image/png", base64: "AAAA" });
    const all = [...r.snapshot.fresh, ...r.snapshot.works];
    expect(all.find((i) => i.id === "vercel:pub").image).toMatch(/^https:\/\/img\.example\.com\//);
    expect(all.find((i) => i.id === `drive:${FILE_ID}`).image).toBe(`/api/preview/${FILE_ID}`);
    expect(all.find((i) => i.id === `drive:${WIP_ID}`).image).toBeUndefined();
    expect(all.find((i) => i.id === `drive:${WIP_ID}`).private).toBe(true);
    expect(all.some((i) => "thumbnailLink" in i)).toBe(false);
  });
  it("does not fetch previews in a dry run", async () => {
    const { deps, writePreview, fetchVercelPreview, fetchDrivePreview } = makeDeps({
      vercel: [vItem("pub")],
      drive: [dItem(FILE_ID, "finished", { thumbnailLink: "https://lh3.googleusercontent.com/t" })],
      repoIndex,
    });
    const r = await runPipeline(deps, { dryRun: true });
    expect(fetchVercelPreview).not.toHaveBeenCalled();
    expect(fetchDrivePreview).not.toHaveBeenCalled();
    expect(writePreview).not.toHaveBeenCalled();
    expect(r.snapshot.fresh.every((i) => i.image === undefined)).toBe(true);
  });
  it("swallows preview failures", async () => {
    const { deps, fetchVercelPreview } = makeDeps({ vercel: [vItem("pub")], repoIndex });
    fetchVercelPreview.mockRejectedValue(new Error("boom"));
    const r = await runPipeline(deps);
    expect(r.snapshot.fresh[0].image).toBeUndefined();
  });
});

describe("preview route handler", () => {
  const snapshot = {
    fresh: [{ id: `drive:${FILE_ID}`, source: "drive", status: "finished", title: "Done" }],
    works: [{ id: `drive:${WIP_ID}`, source: "drive", status: "wip", title: "Secret", private: true }],
  };
  const store = { [FILE_ID]: { contentType: "image/png", base64: Buffer.from("PNGDATA").toString("base64") }, [WIP_ID]: { contentType: "image/png", base64: "AAAA" } };
  const GET = createPreviewHandler({
    readSnapshot: async () => snapshot,
    readPreview: async (id) => store[id] ?? null,
  });
  const call = (id) => GET(new Request("http://localhost/api/preview/x"), { params: Promise.resolve({ id }) });

  it("serves stored bytes with content type for a fresh id", async () => {
    const res = await call(FILE_ID);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("cache-control")).toBe("public, max-age=3600");
    expect(Buffer.from(await res.arrayBuffer()).toString()).toBe("PNGDATA");
  });
  it("returns 404 for WIP ids, unknown ids and malformed ids", async () => {
    for (const id of [WIP_ID, "ZZZZZZZZZZZZZZZZ", "short", "../../etc/passwd", "a".repeat(101), undefined]) {
      expect((await call(id)).status).toBe(404);
    }
  });
  it("returns 404 when the snapshot or the preview is missing", async () => {
    const none = createPreviewHandler({ readSnapshot: async () => null, readPreview: async () => null });
    expect((await none(new Request("http://x"), { params: Promise.resolve({ id: FILE_ID }) })).status).toBe(404);
    const noPreview = createPreviewHandler({ readSnapshot: async () => snapshot, readPreview: async () => null });
    expect((await noPreview(new Request("http://x"), { params: Promise.resolve({ id: FILE_ID }) })).status).toBe(404);
  });
});
