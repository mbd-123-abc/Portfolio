import { safeUrl, toIsoUtc, truncate } from "../sanitize.js";

const API = "https://api.github.com";
const TIMEOUT_MS = 10000;
const MAX_REPOS = 5;

function headers(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

function isEligible(repo) {
  if (!repo || repo.archived || repo.fork) return false;
  const topics = Array.isArray(repo.topics) ? repo.topics : [];
  return !topics.includes("hide");
}

function byPushedDesc(a, b) {
  return (Date.parse(b.pushed_at) || 0) - (Date.parse(a.pushed_at) || 0);
}

/** The five most recently pushed repos that pass the filter. */
export function selectRepos(repos) {
  return (Array.isArray(repos) ? repos : [])
    .filter(isEligible)
    .sort(byPushedDesc)
    .slice(0, MAX_REPOS);
}

/**
 * Pure mapping. `commitsByFullName` maps full_name -> latest commit object
 * (or null/undefined when the lookup failed or was not made).
 * Returns { items, repoIndex }.
 */
export function mapRepos(repos, commitsByFullName = {}) {
  const list = Array.isArray(repos) ? repos : [];

  const repoIndex = {};
  for (const repo of list) {
    if (repo && typeof repo.name === "string") {
      repoIndex[repo.name.toLowerCase()] = {
        private: repo.private === true,
        ...(typeof repo.full_name === "string" ? { full_name: repo.full_name } : {}),
      };
    }
  }

  const items = [];
  for (const repo of selectRepos(list)) {
    const base = {
      id: `github:${repo.full_name}`,
      title: repo.name,
      type: "code",
      status: "wip",
      source: "github",
    };

    if (repo.private === true) {
      items.push({ ...base, date: toIsoUtc(repo.pushed_at), private: true });
      continue;
    }

    const commit = commitsByFullName?.[repo.full_name];
    const commitDate = toIsoUtc(commit?.commit?.author?.date ?? commit?.author?.date);
    const message = commit?.commit?.message ?? commit?.message;
    const item = { ...base, date: commitDate ?? toIsoUtc(repo.pushed_at) };
    const url = safeUrl(repo.html_url);
    if (url) item.url = url;
    // GitHub's public social preview. Public repositories only.
    if (typeof repo.full_name === "string" && /^[\w.-]+\/[\w.-]+$/.test(repo.full_name)) {
      item.image = `https://opengraph.githubassets.com/1/${repo.full_name}`;
    }
    if (commitDate && typeof message === "string") {
      const firstLine = message.split(/\r?\n/)[0].trim();
      const blurb = truncate(firstLine, 120);
      if (blurb) item.blurb = blurb;
    }
    items.push(item);
  }

  return { items, repoIndex };
}

async function fetchLatestCommit(fullName, token, fetchImpl) {
  try {
    const res = await fetchImpl(`${API}/repos/${fullName}/commits?per_page=1`, {
      headers: headers(token),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data) ? data[0] ?? null : null;
  } catch {
    return null;
  }
}

export async function fetchGithub({
  fetchImpl = fetch,
  token = process.env.GITHUB_TOKEN,
} = {}) {
  const res = await fetchImpl(
    `${API}/user/repos?sort=pushed&direction=desc&per_page=100`,
    { headers: headers(token), signal: AbortSignal.timeout(TIMEOUT_MS) },
  );
  if (!res.ok) {
    throw new Error(`GitHub repos request failed with status ${res.status}`);
  }
  const repos = await res.json();
  if (!Array.isArray(repos)) {
    throw new Error("GitHub repos response was not a list");
  }

  const selected = selectRepos(repos).filter((r) => r.private !== true);
  const commitsByFullName = {};
  await Promise.all(
    selected.map(async (repo) => {
      commitsByFullName[repo.full_name] = await fetchLatestCommit(
        repo.full_name,
        token,
        fetchImpl,
      );
    }),
  );

  return mapRepos(repos, commitsByFullName);
}
