import { getSample } from "./sample.js";

const ITEM_KEYS = ["id", "title", "type", "status", "date", "source", "url", "blurb", "image", "private"];
const SAMPLE_KINDS = new Set(["full", "partial", "empty"]);

function json(body, status = 200) {
    return new Response(JSON.stringify(body), {
        status,
        headers: {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
        },
    });
}

function pickItem(raw) {
    const item = {};
    if (raw === null || typeof raw !== "object") return item;
    for (const key of ITEM_KEYS) {
        if (Object.prototype.hasOwnProperty.call(raw, key) && raw[key] !== undefined) {
            // `private` is only ever the boolean true.
            if (key === "private" && raw[key] !== true) continue;
            item[key] = raw[key];
        }
    }
    return item;
}

function pickItems(list) {
    return Array.isArray(list) ? list.map(pickItem) : [];
}

export function createPortfolioHandler({ readSnapshot, nodeEnv }) {
    return async function GET(request) {
        if (nodeEnv === "development") {
            const kind = new URL(request.url).searchParams.get("sample");
            if (SAMPLE_KINDS.has(kind)) {
                return json(getSample(kind));
            }
        }

        try {
            const snapshot = await readSnapshot();
            if (!snapshot || typeof snapshot !== "object") {
                return json({ fresh: [], works: [], updatedAt: null });
            }
            return json({
                fresh: pickItems(snapshot.fresh),
                works: pickItems(snapshot.works),
                updatedAt: snapshot.updatedAt ?? null,
            });
        } catch (error) {
            console.error("Failed to read the portfolio snapshot.", error);
            return json({ error: "Unable to load the portfolio right now." }, 500);
        }
    };
}
