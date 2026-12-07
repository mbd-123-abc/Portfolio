import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { fetchGithub } from "../sources/github.js";
import { fetchVercel } from "../sources/vercel.js";
import { fetchDrive } from "../sources/drive.js";
import { fetchBlog, parseAtom, parseBlogHtml } from "../sources/blog.js";

const dir = join(dirname(fileURLToPath(import.meta.url)), "fixtures");
const read = (name) => readFileSync(join(dir, name), "utf8");
const FEEDS = {
  "indian-decor": read("blog-feed-indian-decor.atom.xml"),
  festivals: read("blog-feed-festivals.atom.xml"),
  "current-events": read("blog-feed-current-events.atom.xml"),
};
const PAGE = read("blog-page.html");

const jsonRes = (body, ok = true, status = 200) => ({
  ok,
  status,
  json: async () => body,
  text: async () => JSON.stringify(body),
});
const textRes = (text, ok = true, status = 200) => ({
  ok,
  status,
  text: async () => text,
});

describe("GitHub adapter request (Req 2.1)", () => {
  it("requests the repo list with the expected URL and headers", async () => {
    const fetchImpl = vi.fn(async () => jsonRes([]));
    await fetchGithub({ fetchImpl, token: "ghp_test" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe(
      "https://api.github.com/user/repos?sort=pushed&direction=desc&per_page=100",
    );
    expect(init.headers).toMatchObject({
      Authorization: "Bearer ghp_test",
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    });
  });
});

describe("Vercel adapter request (Req 3.1)", () => {
  it("requests projects with the Bearer header and no teamId by default", async () => {
    const fetchImpl = vi.fn(async () => jsonRes({ projects: [] }));
    await fetchVercel({ fetchImpl, token: "vt", teamId: undefined });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://api.vercel.com/v9/projects?limit=100");
    expect(init.headers.Authorization).toBe("Bearer vt");
  });

  it("adds teamId when set", async () => {
    const fetchImpl = vi.fn(async () => jsonRes({ projects: [] }));
    await fetchVercel({ fetchImpl, token: "vt", teamId: "team_123" });
    expect(fetchImpl.mock.calls[0][0]).toBe(
      "https://api.vercel.com/v9/projects?limit=100&teamId=team_123",
    );
  });
});

describe("Drive adapter calls (Req 4.1, 4.6)", () => {
  it("calls files.list once per folder and nothing else", async () => {
    const list = vi.fn(async () => ({ data: { files: [] } }));
    const get = vi.fn();
    const exportFn = vi.fn();
    const driveClient = { files: { list, get, export: exportFn } };
    const env = {
      GOOGLE_CLIENT_EMAIL: "a@b.c",
      GOOGLE_PRIVATE_KEY: "k",
      GOOGLE_DRIVE_WIP_FOLDER_ID: "wipF",
      GOOGLE_DRIVE_PORTFOLIO_FOLDER_ID: "portF",
    };
    await fetchDrive({ driveClient, env });
    expect(list).toHaveBeenCalledTimes(2);
    const qs = list.mock.calls.map(([args]) => args.q).sort();
    expect(qs).toEqual([
      "'portF' in parents and trashed = false and mimeType = 'application/vnd.google-apps.document'",
      "'wipF' in parents and trashed = false and mimeType = 'application/vnd.google-apps.document'",
    ]);
    for (const [args] of list.mock.calls) {
      expect(args.orderBy).toBe("modifiedTime desc");
      expect(args.pageSize).toBe(5);
      // Thumbnails are requested for the Portfolio folder only, never WIP.
      expect(args.fields).toBe(
        args.q.includes("'portF'")
          ? "files(id,name,modifiedTime,webViewLink,thumbnailLink)"
          : "files(id,name,modifiedTime,webViewLink)",
      );
    }
    expect(get).not.toHaveBeenCalled();
    expect(exportFn).not.toHaveBeenCalled();
  });
});

describe("Blog parsing (Req 5.1)", () => {
  it("parses an Atom fixture with titles, urls, dates and images", () => {
    const posts = parseAtom(FEEDS["indian-decor"]);
    expect(posts).toHaveLength(5);
    expect(posts[0]).toMatchObject({
      id: "blog:https://spundhann.com/blogs/indian-decor/unraveling-the-enigma-of-urli-exploring-indian-tradition",
      title: "Unraveling the Enigma of Urli: Exploring Indian Tradition",
      url: "https://spundhann.com/blogs/indian-decor/unraveling-the-enigma-of-urli-exploring-indian-tradition",
      type: "blog",
      source: "blog",
    });
    expect(Date.parse(posts[0].date)).toBe(Date.parse("2026-07-28T08:04:21-07:00"));
    expect(posts[0].image).toMatch(/^https:\/\/cdn\.shopify\.com\//);
    const times = posts.map((p) => Date.parse(p.date));
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });

  it("parses the HTML fixture into the five newest posts", () => {
    const posts = parseBlogHtml(PAGE);
    expect(posts.map((p) => p.title)).toEqual([
      "Golu, Navratri, and the Multiplicity of Being",
      "Ganesh Chaturthi: Ganesha, Krishna, and Me",
      "Unraveling the Enigma of Urli: Exploring Indian Tradition",
      "Illuminate Your Home: Discover Stunning Tea Light Holders",
      "Celebrate: Decors and Gifting for Every Occasion",
    ]);
    expect(posts[0].url).toBe(
      "https://spundhann.com/blogs/festivals/golu-navratri-and-the-multiplicity-of-being",
    );
    expect(Date.parse(posts[0].date)).toBe(Date.parse("2026-10-10T03:02:28Z"));
    expect(posts[0].image).toMatch(/^https:\/\/spundhann\.com\/cdn\/shop\/articles\//);
  });

  it("returns [] for empty input", () => {
    expect(parseAtom("")).toEqual([]);
    expect(parseBlogHtml("   ")).toEqual([]);
  });
});

function blogFetch({ page = PAGE, feedsOk = true } = {}) {
  return vi.fn(async (url) => {
    if (url === "https://spundhann.com/pages/blog") {
      return page === null ? textRes("", false, 403) : textRes(page);
    }
    const m = /\/blogs\/([^/]+)\.atom$/.exec(url);
    if (m && feedsOk && FEEDS[m[1]]) return textRes(FEEDS[m[1]]);
    return textRes("not found", false, 404);
  });
}

describe("fetchBlog (Req 5.1, 5.4)", () => {
  it("merges feeds and keeps the five newest across blogs", async () => {
    const posts = await fetchBlog({ fetchImpl: blogFetch() });
    // All three known handles are fetched even if the page does not link them.
    expect(posts).toHaveLength(5);
    const times = posts.map((p) => Date.parse(p.date));
    expect(times).toEqual([...times].sort((a, b) => b - a));
    expect(posts[0].title).toBe("Breaking News: The Curious Case of Bob");
  });

  it("always fetches the three known feeds plus discovered ones", async () => {
    const fetchImpl = blogFetch();
    await fetchBlog({ fetchImpl });
    const urls = fetchImpl.mock.calls.map((c) => c[0]);
    for (const h of ["indian-decor", "festivals", "current-events"]) {
      expect(urls).toContain(`https://spundhann.com/blogs/${h}.atom`);
    }
  });
  it("falls back to the HTML page when every feed fails", async () => {
    const posts = await fetchBlog({ fetchImpl: blogFetch({ feedsOk: false }) });
    expect(posts).toHaveLength(5);
    expect(posts[0].title).toBe("Golu, Navratri, and the Multiplicity of Being");
    expect(posts[0].image).toMatch(/^https:\/\//);
  });

  it("uses known feeds when the page itself fails", async () => {
    const posts = await fetchBlog({ fetchImpl: blogFetch({ page: null }) });
    expect(posts).toHaveLength(5);
    expect(posts[0].title).toBe("Breaking News: The Curious Case of Bob");
  });

  it("throws when zero posts can be parsed", async () => {
    const empty = vi.fn(async () => textRes(""));
    await expect(fetchBlog({ fetchImpl: empty })).rejects.toThrow();
    const garbage = vi.fn(async () => textRes("<html><body>nothing here</body></html>"));
    await expect(fetchBlog({ fetchImpl: garbage })).rejects.toThrow();
    const down = vi.fn(async () => textRes("", false, 500));
    await expect(fetchBlog({ fetchImpl: down })).rejects.toThrow();
  });
});
