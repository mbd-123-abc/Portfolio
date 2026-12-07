import { kv } from "@vercel/kv";

export const SNAPSHOT_KEY = "portfolio_pipeline";

export async function readSnapshot() {
    const snapshot = await kv.get(SNAPSHOT_KEY);
    return snapshot ?? null;
}

export async function writeSnapshot(snapshot) {
    await kv.set(SNAPSHOT_KEY, snapshot);
}

export const PREVIEW_KEY_PREFIX = "portfolio_preview:";
export async function writePreview(fileId, preview) {
    await kv.set(`${PREVIEW_KEY_PREFIX}${fileId}`, preview);
}
export async function readPreview(fileId) {
    return (await kv.get(`${PREVIEW_KEY_PREFIX}${fileId}`)) ?? null;
}
