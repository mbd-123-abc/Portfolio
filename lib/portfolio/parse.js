import { safeImageSrc, safeUrl } from "./sanitize.js";

const MAX_PER_ROW = 3;
const KNOWN_FIELDS = [
  "id",
  "title",
  "type",
  "status",
  "date",
  "source",
  "url",
  "blurb",
  "image",
  "private",
];

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parseItem(raw) {
  if (!isPlainObject(raw)) return undefined;
  if (typeof raw.title !== "string") return undefined;
  const item = {};
  for (const key of KNOWN_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(raw, key)) continue;
    const value = raw[key];
    if (value === undefined) continue;
    if (key === "private") {
      if (value === true) item.private = true;
    } else if (key === "url" || key === "image") {
      const safe = key === "image" ? safeImageSrc(value) : safeUrl(value);
      if (safe !== undefined) item[key] = safe;
    } else {
      item[key] = value;
    }
  }
  return item;
}

function parseRow(rows) {
  const out = [];
  for (const raw of rows) {
    const item = parseItem(raw);
    if (item) out.push(item);
    if (out.length >= MAX_PER_ROW) break;
  }
  return out;
}

/**
 * Defensive parse of the portfolio JSON. Never throws; returns two empty
 * arrays when the input does not have array fields `fresh` and `works`.
 */
export function parsePortfolioResponse(json) {
  try {
    if (
      !isPlainObject(json) ||
      !Array.isArray(json.fresh) ||
      !Array.isArray(json.works)
    ) {
      return { fresh: [], works: [] };
    }
    return { fresh: parseRow(json.fresh), works: parseRow(json.works) };
  } catch {
    return { fresh: [], works: [] };
  }
}
