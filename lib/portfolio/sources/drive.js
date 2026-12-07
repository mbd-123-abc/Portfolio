import { auth, drive } from "@googleapis/drive";
import { safeUrl, toIsoUtc } from "../sanitize.js";

const SCOPE = "https://www.googleapis.com/auth/drive.readonly";
const DOC_MIME = "application/vnd.google-apps.document";
const REQUIRED = [
  "GOOGLE_CLIENT_EMAIL",
  "GOOGLE_PRIVATE_KEY",
  "GOOGLE_DRIVE_WIP_FOLDER_ID",
  "GOOGLE_DRIVE_PORTFOLIO_FOLDER_ID",
];

function toItem(file, status) {
  const item = {
    id: `drive:${file.id}`,
    title: typeof file.name === "string" ? file.name : "",
    type: "writing",
    status,
    source: "drive",
    date: toIsoUtc(file.modifiedTime),
  };
  // WIP docs are private: no link, no preview, marked private.
  if (status === "wip") item.private = true;
  if (status === "finished") {
    const url = safeUrl(file.webViewLink);
    if (url) item.url = url;
    // Internal: used by the pipeline to fetch a preview, never stored.
    if (typeof file.thumbnailLink === "string" && file.thumbnailLink) {
      item.thumbnailLink = file.thumbnailLink;
    }
  }
  return item;
}

/**
 * Pure mapping. WIP files become `wip`, Portfolio files become `finished`.
 * A file id in both lists is kept once, as finished.
 */
export function mapDriveFiles(wipFiles, portfolioFiles) {
  const wip = (Array.isArray(wipFiles) ? wipFiles : []).filter((f) => f && f.id);
  const done = (Array.isArray(portfolioFiles) ? portfolioFiles : []).filter(
    (f) => f && f.id
  );
  const finishedIds = new Set(done.map((f) => f.id));
  const seen = new Set();
  const items = [];
  for (const f of done) {
    if (seen.has(f.id)) continue;
    seen.add(f.id);
    items.push(toItem(f, "finished"));
  }
  for (const f of wip) {
    if (finishedIds.has(f.id) || seen.has(f.id)) continue;
    seen.add(f.id);
    items.push(toItem(f, "wip"));
  }
  return items;
}

function assertEnv(env) {
  const missing = REQUIRED.filter((k) => !env[k]);
  if (missing.length) {
    throw new Error(
      `Drive adapter: missing environment variable(s): ${missing.join(", ")}`
    );
  }
}

function buildClient(env) {
  const jwt = new auth.JWT({
    email: env.GOOGLE_CLIENT_EMAIL,
    key: String(env.GOOGLE_PRIVATE_KEY).replace(/\\n/g, "\n"),
    scopes: [SCOPE],
  });
  return drive({ version: "v3", auth: jwt });
}

async function listFolder(client, folderId, { thumbnails = false } = {}) {
  const res = await client.files.list({
    q: `'${folderId}' in parents and trashed = false and mimeType = '${DOC_MIME}'`,
    orderBy: "modifiedTime desc",
    pageSize: 5,
    // Thumbnails are requested for the Portfolio folder only, never for WIP docs.
    fields: thumbnails
      ? "files(id,name,modifiedTime,webViewLink,thumbnailLink)"
      : "files(id,name,modifiedTime,webViewLink)",
  });
  const files = res && res.data && res.data.files;
  return Array.isArray(files) ? files : [];
}

/** Lists the newest Google Docs in both folders. Never reads file contents. */
export async function fetchDrive({ driveClient, env = process.env } = {}) {
  assertEnv(env);
  const client = driveClient || buildClient(env);
  const [wipFiles, portfolioFiles] = await Promise.all([
    listFolder(client, env.GOOGLE_DRIVE_WIP_FOLDER_ID),
    listFolder(client, env.GOOGLE_DRIVE_PORTFOLIO_FOLDER_ID, { thumbnails: true }),
  ]);
  return mapDriveFiles(wipFiles, portfolioFiles);
}
