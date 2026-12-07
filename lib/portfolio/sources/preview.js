import * as cheerio from "cheerio";
import { auth } from "@googleapis/drive";
import { safeImageSrc, safeUrl } from "../sanitize.js";

const TIMEOUT_MS = 10000;
const MAX_HTML_BYTES = 200 * 1024;
const MAX_IMAGE_BYTES = 300 * 1024;
const SCOPE = "https://www.googleapis.com/auth/drive.readonly";
const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);

/** Screenshot fallback for a production URL. */
export function screenshotUrl(pageUrl) {
  return `https://image.thum.io/get/width/600/${pageUrl}`;
}

/** Read at most `limit` bytes of a response body. Returns a Buffer, or null when it is larger. */
async function readLimited(res, limit, { truncate }) {
  if (!res.body || typeof res.body.getReader !== "function") {
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length <= limit) return buf;
    return truncate ? buf.subarray(0, limit) : null;
  }
  const reader = res.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > limit) {
        if (!truncate) return null;
        chunks.push(value.subarray(0, value.length - (total - limit)));
        break;
      }
      chunks.push(value);
    }
  } finally {
    reader.cancel().catch(() => {});
  }
  return Buffer.concat(chunks);
}

/** Pure: first og:image or twitter:image of an HTML page, resolved and checked. */
export function extractPreviewImage(html, pageUrl) {
  const $ = cheerio.load(String(html ?? ""));
  const names = [
    'meta[property="og:image"]',
    'meta[property="og:image:url"]',
    'meta[name="og:image"]',
    'meta[name="twitter:image"]',
    'meta[property="twitter:image"]',
  ];
  for (const selector of names) {
    const content = $(selector).first().attr("content");
    if (!content || !content.trim()) continue;
    try {
      const resolved = new URL(content.trim(), pageUrl).href;
      if (safeUrl(resolved) && safeImageSrc(resolved) && resolved.startsWith("https://")) {
        return resolved;
      }
    } catch {
      // try the next tag
    }
  }
  return undefined;
}

/**
 * Returns (productionUrl) => Promise<string | undefined>. Never throws.
 * Falls back to a screenshot service when the page has no usable image.
 */
export function createVercelPreviewFetcher({ fetchImpl = fetch } = {}) {
  return async function fetchVercelPreview(productionUrl) {
    try {
      if (typeof productionUrl !== "string" || !safeUrl(productionUrl)) return undefined;
      if (!productionUrl.startsWith("https://")) return undefined;
      try {
        const res = await fetchImpl(productionUrl, {
          headers: { "User-Agent": BROWSER_UA, Accept: "text/html,application/xhtml+xml" },
          redirect: "follow",
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (res.ok) {
          const bytes = await readLimited(res, MAX_HTML_BYTES, { truncate: true });
          const found = extractPreviewImage(bytes?.toString("utf8"), res.url || productionUrl);
          if (found) return found;
        }
      } catch {
        // fall through to the screenshot
      }
      return screenshotUrl(productionUrl);
    } catch {
      return undefined;
    }
  };
}

function isGoogleImageHost(link) {
  try {
    const u = new URL(link);
    return u.protocol === "https:" && /(^|\.)googleusercontent\.com$/.test(u.hostname);
  } catch {
    return false;
  }
}

/**
 * Returns (thumbnailLink) => Promise<{ contentType, base64 } | undefined>.
 * Downloads the Drive thumbnail with the service account's access token.
 * Never throws and never logs the token.
 */
export function createDrivePreviewFetcher({
  fetchImpl = fetch,
  getAccessToken,
  env = process.env,
} = {}) {
  let getToken = getAccessToken;
  if (!getToken) {
    getToken = async () => {
      const jwt = new auth.JWT({
        email: env.GOOGLE_CLIENT_EMAIL,
        key: String(env.GOOGLE_PRIVATE_KEY ?? "").replace(/\\n/g, "\n"),
        scopes: [SCOPE],
      });
      const { token } = await jwt.getAccessToken();
      return token;
    };
  }
  return async function fetchDrivePreview(thumbnailLink) {
    try {
      // Only send the token to Google image hosts.
      if (typeof thumbnailLink !== "string" || !isGoogleImageHost(thumbnailLink)) return undefined;
      const link = thumbnailLink.replace(/=s\d+(-[a-z0-9-]+)?$/i, "") + "=s600";
      const token = await getToken();
      if (!token) return undefined;
      const res = await fetchImpl(link, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) return undefined;
      const contentType = String(res.headers.get("content-type") ?? "")
        .split(";")[0]
        .trim()
        .toLowerCase();
      if (!IMAGE_TYPES.has(contentType)) return undefined;
      const bytes = await readLimited(res, MAX_IMAGE_BYTES, { truncate: false });
      if (!bytes || bytes.length === 0) return undefined;
      return { contentType, base64: bytes.toString("base64") };
    } catch {
      return undefined;
    }
  };
}
