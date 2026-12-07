// Merge, de-duplicate, rank and slice candidates into the two snapshot rows.

const PER_STATUS = 3;

function lower(value) {
  return typeof value === "string" ? value.toLowerCase() : "";
}

function toTime(date) {
  if (typeof date !== "string" && typeof date !== "number") return NaN;
  return new Date(date).getTime();
}

function compare(a, b) {
  const ta = toTime(a.date);
  const tb = toTime(b.date);
  const aOk = Number.isFinite(ta);
  const bOk = Number.isFinite(tb);
  if (aOk && bOk && ta !== tb) return tb - ta;
  if (aOk !== bOk) return aOk ? -1 : 1;
  const ia = String(a.id);
  const ib = String(b.id);
  if (ia !== ib) return ia < ib ? -1 : 1;
  // Same id and date: fall back to content so output never depends on input order.
  const ja = JSON.stringify(a);
  const jb = JSON.stringify(b);
  return ja < jb ? -1 : ja > jb ? 1 : 0;
}

function stripInternal(item) {
  const { repo, sourceText, thumbnailLink, ...rest } = item;
  return rest;
}

/**
 * @param {Array<object>} candidates
 * @param {{ privateRepos?: Set<string> | string[] }} [options]
 * @returns {{ fresh: object[], works: object[] }}
 */
export function buildSnapshot(candidates, { privateRepos } = {}) {
  const list = Array.isArray(candidates) ? candidates.filter((c) => c && typeof c === "object") : [];
  const priv = new Set(
    [...(privateRepos ?? [])].filter((n) => typeof n === "string").map((n) => n.toLowerCase())
  );

  // 1. Private-repository rule.
  const kept = [];
  const droppedNames = new Map(); // lowercase name -> display name
  for (const c of list) {
    if (c.source === "vercel" && priv.has(lower(c.repo))) {
      if (!droppedNames.has(lower(c.repo))) droppedNames.set(lower(c.repo), c.repo);
      else if (c.repo < droppedNames.get(lower(c.repo))) droppedNames.set(lower(c.repo), c.repo);
      continue;
    }
    if (c.source === "github" && priv.has(lower(c.title))) {
      // Private repository: never finished.
      const { url, image, blurb, ...rest } = c;
      kept.push({ ...rest, status: "wip", private: true });
      continue;
    }
    kept.push(c);
  }

  const githubNames = new Set(kept.filter((c) => c.source === "github").map((c) => lower(c.title)));
  for (const [key, name] of droppedNames) {
    if (githubNames.has(key)) continue;
    // Name-only item. Deployment data is not used; no date means lowest priority.
    kept.push({
      id: `github:${name}`,
      title: name,
      type: "code",
      status: "wip",
      source: "github",
      private: true,
    });
  }

  // 2. De-duplicate by repository: the Vercel item wins over the GitHub item.
  const vercelRepos = new Set(
    kept.filter((c) => c.source === "vercel" && c.repo).map((c) => lower(c.repo))
  );
  const deduped = kept.filter((c) => !(c.source === "github" && vercelRepos.has(lower(c.title))));

  // 3. Sort, then drop duplicate ids (keeps the first in sorted order).
  const sorted = [...deduped].sort(compare);
  const seen = new Set();
  const unique = [];
  for (const c of sorted) {
    if (seen.has(c.id)) continue;
    seen.add(c.id);
    unique.push(c);
  }

  // 4. Slice per status and strip internal fields.
  const pick = (status) =>
    unique
      .filter((c) => c.status === status)
      .slice(0, PER_STATUS)
      .map(stripInternal);

  return { fresh: pick("finished"), works: pick("wip") };
}
