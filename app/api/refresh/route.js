import { runPipeline } from "../../../lib/portfolio/pipeline.js";
import { fetchGithub } from "../../../lib/portfolio/sources/github.js";
import { fetchVercel } from "../../../lib/portfolio/sources/vercel.js";
import { fetchDrive } from "../../../lib/portfolio/sources/drive.js";
import { fetchBlog } from "../../../lib/portfolio/sources/blog.js";
import {
    createVercelPreviewFetcher,
    createDrivePreviewFetcher,
} from "../../../lib/portfolio/sources/preview.js";
import * as store from "../../../lib/portfolio/store.js";
import { createRefreshHandler } from "../../../lib/portfolio/refreshHandler.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const handler = createRefreshHandler({
    getSecret: () => process.env.CRON_SECRET,
    buildDeps: () => ({
        sources: {
            github: () => fetchGithub(),
            vercel: () => fetchVercel(),
            drive: () => fetchDrive(),
            blog: () => fetchBlog(),
        },
        store,
        fetchVercelPreview: createVercelPreviewFetcher(),
        fetchDrivePreview: createDrivePreviewFetcher(),
    }),
    runPipeline,
});

export async function GET(request) {
    return handler(request);
}
