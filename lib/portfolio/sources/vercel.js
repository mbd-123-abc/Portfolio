import { safeUrl, toIsoUtc } from "../sanitize.js";

const ENDPOINT = "https://api.vercel.com/v9/projects?limit=100";
const TIMEOUT_MS = 10000;

function toHttpsUrl(host) {
  if (typeof host !== "string" || !host.trim()) return undefined;
  const h = host.trim();
  return safeUrl(/^https?:\/\//i.test(h) ? h : `https://${h}`);
}

function productionUrl(production) {
  const aliases = Array.isArray(production.alias) ? production.alias : [];
  return toHttpsUrl(aliases[0]) ?? toHttpsUrl(production.url);
}

/**
 * Pure mapping from a Vercel projects array to candidates. Only projects whose
 * production deployment is READY qualify. `repo` and `repoFullName` are
 * internal fields used for matching and are stripped before storing.
 */
export function mapProjects(projects) {
  if (!Array.isArray(projects)) return [];
  const out = [];
  for (const project of projects) {
    if (!project || typeof project !== "object") continue;
    const production = project.targets?.production;
    if (!production || production.readyState !== "READY") continue;
    if (project.id == null || typeof project.name !== "string") continue;
    const date = toIsoUtc(production.createdAt);
    if (!date) continue;

    const link = project.link;
    const candidate = {
      id: `vercel:${project.id}`,
      title: project.name,
      type: "code",
      status: "finished",
      date,
      source: "vercel",
      repo: link?.repo ?? project.name,
    };
    if (link?.org && link?.repo) {
      candidate.repoFullName = `${link.org}/${link.repo}`;
    }
    const url = productionUrl(production);
    if (url) candidate.url = url;
    out.push(candidate);
  }
  return out;
}

export async function fetchVercel({
  fetchImpl = fetch,
  token = process.env.VERCEL_TOKEN,
  teamId = process.env.VERCEL_TEAM_ID,
} = {}) {
  if (!token) throw new Error("Vercel request failed: missing token");
  const url = teamId
    ? `${ENDPOINT}&teamId=${encodeURIComponent(teamId)}`
    : ENDPOINT;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetchImpl(url, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Vercel request failed with status ${res.status}`);
    }
    const body = await res.json();
    return mapProjects(body?.projects);
  } catch (err) {
    if (err?.name === "AbortError") {
      throw new Error("Vercel request timed out");
    }
    // Rethrow with a message that cannot contain the token.
    const message = String(err?.message ?? "unknown error").split(token).join("[redacted]");
    throw new Error(message);
  } finally {
    clearTimeout(timer);
  }
}
