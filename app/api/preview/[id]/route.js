import { createPreviewHandler } from "@/lib/portfolio/previewHandler.js";
import { readSnapshot, readPreview } from "@/lib/portfolio/store.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request, context) {
    return createPreviewHandler({ readSnapshot, readPreview })(request, context);
}
