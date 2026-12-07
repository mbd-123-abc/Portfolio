// Fake sample data for layout checks (?sample=full|partial|empty in development).
// All content is obviously fake and every URL points at example.com.

const BLURB_120 =
    "Sample blurb text that is written to be exactly one hundred and twenty characters long for layout checks only, okay, ye.";

const LONG_TITLE =
    "Sample Project With An Extremely Long Title That Keeps Going To Test How The Layout Wraps Or Truncates Text";

const FRESH_ITEMS = [
    {
        id: "sample-fresh-1",
        title: "Sample Finished Project",
        type: "code",
        status: "finished",
        date: "2025-03-03T10:00:00.000Z",
        source: "vercel",
        url: "https://example.com/sample-finished",
        blurb: "A short fake blurb for a finished item.",
        image: "https://example.com/sample-finished.png",
    },
    {
        id: "sample-fresh-2",
        title: "Sample Finished Without Image",
        type: "writing",
        status: "finished",
        date: "2025-03-02T10:00:00.000Z",
        source: "drive",
        url: "https://example.com/sample-no-image",
        blurb: BLURB_120,
    },
    {
        id: "sample-fresh-3",
        title: LONG_TITLE,
        type: "blog",
        status: "finished",
        date: "2025-03-01T10:00:00.000Z",
        source: "blog",
        url: "https://example.com/sample-long-title",
        blurb: "Fake blurb paired with a very long title.",
    },
];

const WORK_ITEMS = [
    {
        id: "sample-work-1",
        title: "Sample Work In Progress",
        type: "code",
        status: "wip",
        date: "2025-03-03T09:00:00.000Z",
        source: "github",
        url: "https://example.com/sample-wip",
        blurb: "Fake first line of a commit message.",
    },
    {
        id: "sample-work-2",
        title: "Sample WIP Without Link",
        type: "writing",
        status: "wip",
        date: "2025-03-02T09:00:00.000Z",
        source: "drive",
        blurb: "A work in progress that has no url.",
        private: true,
    },
    {
        id: "sample-work-3",
        title: "Sample Private WIP",
        type: "code",
        status: "wip",
        private: true,
        date: "2025-03-01T09:00:00.000Z",
        source: "github",
    },
];

const UPDATED_AT = "2025-03-03T12:00:00.000Z";

function clone(items) {
    return items.map((item) => ({ ...item }));
}

export function getSample(kind) {
    switch (kind) {
        case "full":
            return {
                fresh: clone(FRESH_ITEMS),
                works: clone(WORK_ITEMS),
                updatedAt: UPDATED_AT,
            };
        case "partial":
            return {
                fresh: clone(FRESH_ITEMS.slice(0, 1)),
                works: clone(WORK_ITEMS.slice(0, 2)),
                updatedAt: UPDATED_AT,
            };
        case "empty":
            return { fresh: [], works: [], updatedAt: null };
        default:
            return undefined;
    }
}
