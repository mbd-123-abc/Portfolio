import { createPortfolioHandler } from "@/lib/portfolio/portfolioHandler.js";
import { readSnapshot } from "@/lib/portfolio/store.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
    return createPortfolioHandler({
        readSnapshot,
        nodeEnv: process.env.NODE_ENV,
    })(request);
}
