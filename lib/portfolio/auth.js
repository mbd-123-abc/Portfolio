import { createHash, timingSafeEqual } from "node:crypto";

function digest(value) {
  return createHash("sha256").update(value, "utf8").digest();
}

export function isAuthorized(header, secret) {
  if (typeof secret !== "string" || secret.length === 0) return false;
  const given = typeof header === "string" ? header : "";
  // Equal-length digests: no early exit on length differences.
  return timingSafeEqual(digest(given), digest(`Bearer ${secret}`)) && typeof header === "string";
}
