const MAX_BLURB = 120;

/**
 * Cut text to at most n UTF-16 code units without leaving a lone high
 * surrogate at the end.
 */
export function truncate(text, n) {
  if (typeof text !== "string") return "";
  const limit = Math.max(0, Math.floor(Number(n)) || 0);
  if (text.length <= limit) return text;
  let end = limit;
  if (end > 0) {
    const last = text.charCodeAt(end - 1);
    if (last >= 0xd800 && last <= 0xdbff) end -= 1;
  }
  return text.slice(0, end);
}

/** Replace em dashes (U+2014) and en dashes (U+2013) with ", ". */
export function replaceDashes(text) {
  if (typeof text !== "string") return "";
  return text.replace(/\s*[\u2013\u2014]\s*/g, ", ");
}

/**
 * Plain-text blurb: no markdown markers, no control characters, no em or en
 * dashes, single spaces only, trimmed, one sentence, at most 120 characters.
 */
export function cleanBlurb(text) {
  if (typeof text !== "string") return "";
  const cleaned = replaceDashes(
    text.replace(/[\u0000-\u001f\u007f-\u009f]/g, " ").replace(/[*_`#[\]]/g, ""),
  )
    .replace(/\s+/g, " ")
    .trim();
  // Keep only the first sentence: cut after the first . ! or ? followed by whitespace or end.
  const match = cleaned.match(/^.*?[.!?](?=\s|$)/);
  const sentence = match ? match[0] : cleaned;
  return truncate(sentence, MAX_BLURB).trim();
}

/** Returns the URL string only for parseable http: or https: URLs. */
export function safeUrl(value) {
  if (typeof value !== "string") return undefined;
  try {
    const url = new URL(value);
    if (url.protocol === "http:" || url.protocol === "https:") return value;
  } catch {
    // fall through
  }
  return undefined;
}

const PREVIEW_PATH = /^\/api\/preview\/[A-Za-z0-9_-]+$/;

/**
 * Image source check: an absolute https URL, or the same-origin preview path
 * `/api/preview/<id>`. Anything else returns undefined.
 */
export function safeImageSrc(value) {
  if (typeof value !== "string") return undefined;
  if (PREVIEW_PATH.test(value)) return value;
  try {
    if (new URL(value).protocol === "https:") return value;
  } catch {
    // fall through
  }
  return undefined;
}

const ISO_WITH_ZONE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}(?::?\d{2})?)$/;

/**
 * Normalize epoch milliseconds, ISO with Z, or ISO with numeric offset to an
 * ISO 8601 UTC string. Returns undefined for anything else.
 */
export function toIsoUtc(value) {
  let ms;
  if (typeof value === "number") {
    ms = value;
  } else if (typeof value === "string") {
    const s = value.trim();
    if (!ISO_WITH_ZONE.test(s)) return undefined;
    // Insert a colon in +hhmm offsets so every engine parses them.
    const normalized = s.replace(/([+-]\d{2})(\d{2})$/, "$1:$2");
    ms = Date.parse(normalized);
  } else {
    return undefined;
  }
  if (!Number.isFinite(ms)) return undefined;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toISOString();
}
