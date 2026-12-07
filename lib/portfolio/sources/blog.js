import * as cheerio from "cheerio";
import { safeUrl, toIsoUtc } from "../sanitize.js";

const BASE_URL = "https://spundhann.com";
const PAGE_URL = `${BASE_URL}/pages/blog`;
const KNOWN_HANDLES = ["indian-decor", "festivals", "current-events"];
const TIMEOUT_MS = 10000;
const KEEP = 5;
const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

function collapse(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim();
}

function absolute(href, baseUrl) {
  if (typeof href !== "string" || !href.trim()) return undefined;
  try {
    return safeUrl(new URL(href.trim(), baseUrl).href);
  } catch {
    return undefined;
  }
}

function imageUrl(src, baseUrl) {
  const url = absolute(src, baseUrl);
  if (!url) return undefined;
  return new URL(url).protocol === "https:" ? url : undefined;
}

function byDateDesc(a, b) {
  return Date.parse(b.date) - Date.parse(a.date);
}

function newest(candidates, n = KEEP) {
  const seen = new Set();
  const unique = [];
  for (const c of candidates) {
    if (seen.has(c.id)) continue;
    seen.add(c.id);
    unique.push(c);
  }
  return unique.sort(byDateDesc).slice(0, n);
}

function build({ title, url, date, image, sourceText }) {
  const candidate = {
    id: `blog:${url}`,
    title,
    type: "blog",
    status: "finished",
    date,
    source: "blog",
    url,
  };
  if (image) candidate.image = image;
  if (sourceText) candidate.sourceText = sourceText;
  return candidate;
}

/** Parse an Atom feed into the five newest candidates (newest first). */
export function parseAtom(xml, baseUrl = BASE_URL) {
  if (typeof xml !== "string" || !xml.trim()) return [];
  const $ = cheerio.load(xml, { xmlMode: true });
  const out = [];
  $("entry").each((_, el) => {
    const entry = $(el);
    const title = collapse(entry.children("title").first().text());
    const links = entry.children("link");
    const alt =
      links.filter((_i, l) => (l.attribs?.rel ?? "alternate") === "alternate").first();
    const url = absolute(alt.attr("href"), baseUrl);
    const date = toIsoUtc(collapse(entry.children("published").first().text()));
    if (!title || !url || !date) return;

    const html = entry.children("content").first().text();
    const frag = cheerio.load(html || "", null, false);
    const image = imageUrl(frag("img").first().attr("src"), baseUrl);
    frag("script, style").remove();
    const sourceText = collapse(frag.root().text());
    out.push(build({ title, url, date, image, sourceText }));
  });
  return newest(out);
}

/** Parse the blog page's post cards into the five newest candidates. */
export function parseBlogHtml(html, baseUrl = BASE_URL) {
  if (typeof html !== "string" || !html.trim()) return [];
  const $ = cheerio.load(html);
  const out = [];
  $("div.featured-blog-posts-card").each((_, el) => {
    const card = $(el);
    const href =
      card.find("a.featured-blog-posts-card__link").first().attr("href") ||
      card.attr("data-card-link");
    const url = absolute(href, baseUrl);
    const title = collapse(
      card.find(".featured-blog-posts-card__content h4").first().text(),
    );
    const date = toIsoUtc(
      card.find(".blog-post-details time[datetime]").first().attr("datetime"),
    );
    if (!title || !url || !date) return;
    const image = imageUrl(
      card.find(".featured-blog-posts-card__image img").first().attr("src"),
      baseUrl,
    );
    const sourceText = collapse(
      card.find("rte-formatter.blog-post-card__content-text").first().text(),
    );
    out.push(build({ title, url, date, image, sourceText }));
  });
  return newest(out);
}

async function getText(fetchImpl, url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetchImpl(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "*/*" },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Blog request failed: ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

function discoverHandles(html) {
  const handles = new Set();
  if (typeof html === "string") {
    const $ = cheerio.load(html);
    $("a[href], [data-card-link]").each((_, el) => {
      const href = el.attribs.href ?? el.attribs["data-card-link"] ?? "";
      const m = /\/blogs\/([^/?#]+)\/[^/?#]+/.exec(href);
      if (m) handles.add(m[1]);
    });
  }
  // Always include the known handles so a blog is never skipped.
  return [...new Set([...KNOWN_HANDLES, ...handles])];
}

export async function fetchBlog({ fetchImpl = fetch } = {}) {
  let pageHtml;
  try {
    pageHtml = await getText(fetchImpl, PAGE_URL);
  } catch {
    pageHtml = undefined;
  }

  const handles = discoverHandles(pageHtml);
  const feeds = await Promise.allSettled(
    handles.map(async (h) =>
      parseAtom(
        await getText(fetchImpl, `${BASE_URL}/blogs/${encodeURIComponent(h)}.atom`),
        BASE_URL,
      ),
    ),
  );
  const fromFeeds = newest(
    feeds.flatMap((r) => (r.status === "fulfilled" ? r.value : [])),
  );
  if (fromFeeds.length) return fromFeeds;

  const fromHtml = pageHtml ? parseBlogHtml(pageHtml, BASE_URL) : [];
  if (fromHtml.length) return fromHtml;
  throw new Error("Blog request failed: no posts parsed");
}
