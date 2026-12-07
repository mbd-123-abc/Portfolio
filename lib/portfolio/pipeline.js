import { buildSnapshot } from "./rank.js";
import { cleanBlurb, safeImageSrc } from "./sanitize.js";

const SOURCE_NAMES = ["github", "vercel", "drive", "blog"];

function storeWriteError(cause) {
  const err = new Error("Failed to write the portfolio snapshot");
  err.name = "StoreWriteError";
  err.cause = cause;
  return err;
}

function logFailure(name, error) {
  // Only the source name and message: never tokens, headers or private details.
  console.error(`Portfolio source "${name}" failed: ${String(error?.message ?? "unknown error")}`);
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

/** Drops internal fields and sets the blurb: commit line (public GitHub) or blog excerpt only. */
function withBlurb(item) {
  const { sourceText, repo, ...rest } = item;
  delete rest.blurb;
  if (item.private === true || item.type === "writing") return rest;
  let text;
  if (item.source === "github") text = item.blurb;
  else if (item.source === "blog") text = sourceText ?? item.blurb;
  const blurb = cleanBlurb(text);
  if (blurb) rest.blurb = blurb;
  return rest;
}

export async function runPipeline(deps, { dryRun = false } = {}) {
  const {
    sources,
    store,
    fetchVercelPreview,
    fetchDrivePreview,
    now = () => new Date(),
  } = deps;

  // 1. Previous snapshot. A read failure does not abort the run.
  let previous = null;
  try {
    previous = await store.readSnapshot();
  } catch (error) {
    logFailure("snapshot-read", error);
  }

  // 2. Run all sources in parallel.
  const settled = await Promise.allSettled(
    SOURCE_NAMES.map(async (name) => sources[name]())
  );

  const status = {};
  const results = {};
  settled.forEach((outcome, i) => {
    const name = SOURCE_NAMES[i];
    if (outcome.status === "fulfilled") {
      status[name] = "ok";
      results[name] = outcome.value;
    } else {
      status[name] = "failed";
      logFailure(name, outcome.reason);
    }
  });

  const failedNames = SOURCE_NAMES.filter((n) => status[n] === "failed");
  if (failedNames.length === SOURCE_NAMES.length) {
    return {
      sources: status,
      snapshot: { fresh: [], works: [], updatedAt: null },
      wrote: false,
      allFailed: true,
    };
  }

  // 3. Items from the previous snapshot for failed sources.
  const previousItems = [...asArray(previous?.fresh), ...asArray(previous?.works)];
  const reused = previousItems.filter(
    (item) => item && typeof item === "object" && failedNames.includes(item.source)
  );

  // 4. Candidates from successful sources.
  let githubItems = [];
  let repoIndex = {};
  if (status.github === "ok") {
    const g = results.github;
    if (Array.isArray(g)) {
      githubItems = g;
    } else {
      githubItems = asArray(g?.items);
      repoIndex = g?.repoIndex && typeof g.repoIndex === "object" ? g.repoIndex : {};
    }
  }
  let vercelItems = status.vercel === "ok" ? asArray(results.vercel) : [];
  if (status.github === "failed") {
    // Privacy of linked repositories is unknown: fail closed.
    vercelItems = vercelItems.filter((c) => !c?.repoFullName);
  }
  const fresh = [
    ...githubItems,
    ...vercelItems,
    ...(status.drive === "ok" ? asArray(results.drive) : []),
    ...(status.blog === "ok" ? asArray(results.blog) : []),
    ...reused,
  ];

  const privateRepos = Object.entries(repoIndex)
    .filter(([, info]) => info && info.private === true)
    .map(([name]) => name);

  // 5. Rank, then previews and blurbs. buildSnapshot strips sourceText, so restore it by id.
  const ranked = buildSnapshot(fresh, { privateRepos });
  const sourceTextById = new Map();
  for (const c of fresh) {
    if (c && typeof c.sourceText === "string" && c.sourceText) sourceTextById.set(c.id, c.sourceText);
  }
  const thumbnailById = new Map();
  for (const c of fresh) {
    if (c && c.source === "drive" && c.status === "finished" && typeof c.thumbnailLink === "string") {
      thumbnailById.set(c.id, c.thumbnailLink);
    }
  }
  const withText = (item) =>
    sourceTextById.has(item.id) ? { ...item, sourceText: sourceTextById.get(item.id) } : item;
  const toBlurb = [...ranked.fresh, ...ranked.works].map(withText);
  const byId = new Map(fresh.filter((c) => c && c.id).map((c) => [c.id, c]));
  // The linked repository's public info, or undefined when private or unknown.
  const publicRepoInfo = (item) => {
    const full = byId.get(item.id)?.repoFullName;
    if (typeof full !== "string") return undefined;
    const info = repoIndex[full.split("/")[1]?.toLowerCase()];
    if (
      !info ||
      info.private !== false ||
      typeof info.full_name !== "string" ||
      info.full_name.toLowerCase() !== full.toLowerCase()
    ) {
      return undefined;
    }
    return info;
  };
  // Card previews for items in the final six. Failures leave the item without an image.
  if (!dryRun) {
    await Promise.all(
      toBlurb.map(async (item, i) => {
        try {
          if (
            item.source === "vercel" &&
            item.status === "finished" &&
            typeof fetchVercelPreview === "function" &&
            typeof item.url === "string" &&
            publicRepoInfo(item)
          ) {
            const image = await fetchVercelPreview(item.url);
            if (typeof image === "string" && safeImageSrc(image)) {
              toBlurb[i] = { ...item, image };
            }
          } else if (
            item.source === "drive" &&
            item.status === "finished" &&
            typeof fetchDrivePreview === "function" &&
            typeof store.writePreview === "function" &&
            thumbnailById.has(item.id)
          ) {
            const fileId = item.id.slice("drive:".length);
            const preview = await fetchDrivePreview(thumbnailById.get(item.id));
            if (
              preview &&
              typeof preview.base64 === "string" &&
              typeof preview.contentType === "string"
            ) {
              await store.writePreview(fileId, preview);
              toBlurb[i] = { ...item, image: `/api/preview/${fileId}` };
            }
          }
        } catch {
          // No preview for this item.
        }
      }),
    );
  }
  const items = toBlurb.map(withBlurb);
  const nextFresh = items.filter((i) => i.status === "finished");
  const nextWorks = items.filter((i) => i.status === "wip");

  const snapshot = {
    fresh: nextFresh,
    works: nextWorks,
    updatedAt: now().toISOString(),
  };

  // 6. Write.
  if (dryRun) {
    return { sources: status, snapshot, wrote: false, allFailed: false };
  }
  try {
    await store.writeSnapshot(snapshot);
  } catch (error) {
    logFailure("store", error);
    throw storeWriteError(error);
  }

  return { sources: status, snapshot, wrote: true, allFailed: false };
}
