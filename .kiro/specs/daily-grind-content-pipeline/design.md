# Design Document

## Overview

A nightly pipeline collects recent work from four sources, labels each item `finished` or `wip`, and saves the newest three of each label to Vercel KV. The Daily Grind desktop page reads that saved result and draws it over `DailyGrind.png`.

Key decisions:

- **Pure core, thin edges.** Ranking, de-duplication, status rules, text cleaning, URL checks and response parsing are pure functions in `lib/portfolio/`. Network calls sit in small adapters that the pipeline receives as arguments. This keeps the logic testable without network access or KV.
- **Rank first, then previews and blurbs.** The pipeline ranks all candidates, keeps six, and only then fetches preview images and sets blurbs. Blurbs are plain text taken from commit messages and blog excerpts. No text is generated.
- **Private data is dropped at the adapter.** The GitHub adapter never requests a private repository's commits or description. Private details therefore cannot reach the merge step, the store, or the browser. Private items carry `private: true` and the page draws an incognito icon for them.
- **Snapshot reuse for failures.** When a source fails, the pipeline takes that source's items from the previous snapshot (requirement 8.3). The snapshot holds six items, so a failed source can only contribute items that were in the top three last time.
- **Overlay by percentage.** The page keeps the artwork at 3:2 and positions text with percentages and container-relative font sizes, so the text follows the artwork at any window size.
- **Dev triggers are gated by `NODE_ENV`.** `?sample=` on the page and `?dryRun=1` on the refresh route let you test before the first nightly run.

Assumptions to confirm during implementation:

- The Vercel projects response includes `targets.production` for each project. The `dryRun` call will show the real shape, and the adapter handles both a present and a missing value.
- The blog's HTML structure is not known yet. The first implementation task inspects the live page and saves an HTML fixture and an Atom fixture for tests.
- Only native Google Docs are listed. Drive shortcuts are ignored.

## Architecture

```mermaid
flowchart TD
    Cron[Vercel Cron<br/>08:00 UTC daily] -->|GET + Bearer CRON_SECRET| Refresh[/api/refresh]
    Owner[Owner: curl with secret] -->|GET ?dryRun=1| Refresh
    Refresh --> Auth{Secret valid?}
    Auth -- no --> R401[401 or 500]
    Auth -- yes --> Pipeline[runPipeline]
    Pipeline --> GH[GitHub adapter]
    Pipeline --> VC[Vercel adapter]
    Pipeline --> GD[Drive adapter]
    Pipeline --> BL[Blog adapter]
    GH --> Merge[merge, dedupe, rank, slice]
    VC --> Merge
    GD --> Merge
    BL --> Merge
    Prev[(previous snapshot)] -.failed source items.-> Merge
    Merge --> Blurbs[previews and blurbs<br/>commit line or cleaned excerpt]
    Blurbs --> KV[(Vercel KV<br/>portfolio_pipeline<br/>portfolio_preview:id)]
    KV --> Read[/api/portfolio]
    KV --> Prev[/api/preview/id]
    Read --> Page[desktopDailyGrind.js]
    Sample[sample.js] -.dev only.-> Read
```

Run order inside `runPipeline`:

1. Load the previous snapshot.
2. Fetch all four sources in parallel with `Promise.allSettled`, each with a 10-second timeout.
3. For each failed source, take that source's items from the previous snapshot.
4. Build the candidate list: new items from successful sources plus reused items.
5. Apply the private-repository rules and Vercel/GitHub de-duplication.
6. Rank and slice into `fresh` (3) and `works` (3).
7. Fetch preview images for the six remaining items (skipped in a dry run).
8. Set blurbs on the six items: the commit line for public GitHub items and the cleaned excerpt for blog items.
9. Write the snapshot (skipped in a dry run).

### File layout

| Path | Purpose |
| --- | --- |
| `app/api/refresh/route.js` | Auth check, calls `runPipeline`, builds the response |
| `app/api/portfolio/route.js` | Reads KV, or returns a sample in development |
| `app/dailygrind/desktopDailyGrind.js` | Fetches data and draws the overlay (becomes a client component) |
| `lib/portfolio/pipeline.js` | `runPipeline(deps, options)` |
| `lib/portfolio/rank.js` | `buildSnapshot(candidates)`: dedupe, sort, slice |
| `lib/portfolio/sources/github.js` | Repository list, latest commit, mapping |
| `lib/portfolio/sources/vercel.js` | Project list and mapping |
| `lib/portfolio/sources/drive.js` | Folder listing and mapping |
| `lib/portfolio/sources/blog.js` | Atom and HTML parsing |
| `lib/portfolio/previewHandler.js` | Serves a stored Drive preview image |
| `lib/portfolio/sources/preview.js` | Vercel page image and Drive thumbnail fetchers |
| `app/api/preview/[id]/route.js` | `GET /api/preview/<file id>` |
| `lib/portfolio/sanitize.js` | `cleanBlurb`, `replaceDashes`, `truncate`, `safeUrl`, `safeImageSrc` |
| `lib/portfolio/store.js` | KV reads and writes |
| `lib/portfolio/sample.js` | Sample snapshots for development |
| `lib/portfolio/auth.js` | `isAuthorized(request)` |
| `lib/portfolio/parse.js` | `parsePortfolioResponse` used by the page |
| `lib/portfolio/slots.js` | Pixel coordinates of every slot in the artwork |
| `vercel.json` | Cron entry |

## Components and Interfaces

### Refresh_Route

```js
// app/api/refresh/route.js
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function GET(request) { /* ... */ }
```

- Returns 500 if `CRON_SECRET` is unset, 401 if the `Authorization` header is not `Bearer <CRON_SECRET>`. Both checks happen before any adapter is created. The comparison uses `crypto.timingSafeEqual` on SHA-256 digests of both strings.
- Reads `dryRun=1` from the query string.
- On success returns `200` with:

```json
{
  "dryRun": false,
  "sources": { "github": "ok", "vercel": "ok", "drive": "failed", "blog": "ok" },
  "updatedAt": "2026-12-07T08:00:03.120Z"
}
```

- A dry run adds `fresh` and `works` to the body.
- Returns `502` if all four sources fail (store untouched) and `500` if the KV write fails.
- Nothing in the page or `/api/portfolio` imports or calls this route.

### Read_Route

```js
// app/api/portfolio/route.js
export async function GET(request) {
  // 1. if NODE_ENV === "development" and ?sample is full|partial|empty -> sample snapshot
  // 2. else read "portfolio_pipeline" from KV; missing -> { fresh: [], works: [], updatedAt: null }
  // 3. pick only Portfolio_Item fields before responding
}
```

- Uses `Cache-Control: no-store`, matching `stickyNotes`.
- On a KV error returns `500` with `{ "error": "Unable to load the portfolio right now." }`.
- Never imports an adapter.

### Pipeline

```js
// lib/portfolio/pipeline.js
runPipeline({ sources, store, fetchVercelPreview, fetchDrivePreview, now }, { dryRun })
// sources: { github, vercel, drive, blog }  each: () => Promise<Candidate[]>
// returns: { sources: {name: "ok"|"failed"}, snapshot, wrote: boolean }
```

All dependencies are arguments, so tests pass fakes.

### Source adapters

Each adapter returns `Candidate[]`, where a Candidate is a Portfolio_Item plus an optional internal `sourceText` that is never stored.

**GitHub** (`sources/github.js`)

- `GET https://api.github.com/user/repos?sort=pushed&direction=desc&per_page=100` with `Authorization: Bearer $GITHUB_TOKEN`, `Accept: application/vnd.github+json` and `X-GitHub-Api-Version: 2022-11-28`.
- Returns two things: a `repoIndex` (name → `{ private }`) for every repository on the page, and WIP candidates.
- Candidate repositories: not archived, not a fork, no `hide` topic, first five by `pushed_at`.
- Public: `GET /repos/{full_name}/commits?per_page=1`. `title` = repo name, `url` = `html_url`, `blurb` = first line of the commit message, `date` = `commit.author.date`.
- Public items also get `image` = `https://opengraph.githubassets.com/1/<full_name>`.
- Private: no further requests. `title` = repo name, `date` = `pushed_at`, `private: true`, and no `url`, `blurb` or `image`.
- A failed commit lookup for one public repository drops that repository's blurb and uses `pushed_at` as the date. It does not fail the source.
- The `repoIndex` is exposed through the adapter result so the Vercel step can check privacy.

**Vercel** (`sources/vercel.js`)

- `GET https://api.vercel.com/v9/projects?limit=100` (plus `teamId` when `VERCEL_TEAM_ID` is set) with `Authorization: Bearer $VERCEL_TOKEN`.
- A project qualifies when `targets.production.readyState === "READY"`.
- `date` = `targets.production.createdAt` (milliseconds, converted to ISO). `title` = project name. `url` = `https://` plus the first production alias.
- `repo` = `link.repo` when the project has a Git link, otherwise the project name. This value is used for matching and is not stored.
- Vercel items have no blurb. For items in the final six (not a dry run) whose linked repository is public, the pipeline fetches the production page and sets `image` to its `og:image` or `twitter:image`, falling back to `https://image.thum.io/get/width/600/<url>`.

**Drive** (`sources/drive.js`)

- Uses `@googleapis/drive` with a service-account JWT and the scope `https://www.googleapis.com/auth/drive.readonly`.
- One `files.list` call per folder: `q = "'<folderId>' in parents and trashed = false and mimeType = 'application/vnd.google-apps.document'"`, `orderBy = "modifiedTime desc"`, `pageSize = 5`, `fields = "files(id,name,modifiedTime,webViewLink)"`, plus `thumbnailLink` for the Portfolio folder only.
- WIP folder → `status: "wip"`. Portfolio folder → `status: "finished"`. A file id found in both folders is kept only as finished.
- WIP items get `private: true`, no `url` and no `image`.
- For finished items in the final six (not a dry run), the pipeline downloads the thumbnail with the service account token, stores it in KV under `portfolio_preview:<file id>`, and sets `image` to `/api/preview/<file id>`. `thumbnailLink` is internal and never stored in the snapshot.
- No file content is requested and no blurb is set.
- Both folders must be shared with the service account's email address as Viewer. This works across your Google accounts, because each folder only needs to be shared with the service account.

**Blog** (`sources/blog.js`)

- Fetches the blog page, looks for an Atom link (`<link rel="alternate" type="application/atom+xml">`) or derives `/blogs/<handle>.atom` from post links, and parses the feed with `cheerio` in XML mode. Falls back to parsing the page HTML when no feed loads.
- Each entry: `title`, absolute `url`, `date` from `published`, `image` from `media:thumbnail` or the first `<img>` in the entry content, and `sourceText` from the entry summary with HTML removed. `sourceText` becomes the blurb after `cleanBlurb`.
- Zero parsed posts throws, so the source counts as failed.
- The five newest posts are returned.

### Merge, rank and slice

```js
// lib/portfolio/rank.js
buildSnapshot(candidates, { privateRepos })
// -> { fresh: Item[3], works: Item[3] }
```

Steps, in order:

1. **Private-repository rule.** Drop any Vercel candidate whose `repo` is in `privateRepos`. Add a name-only WIP candidate for that repository if the GitHub list does not already contain it.
2. **De-duplication by repository.** If a Vercel candidate and a GitHub candidate share a repo name (case-insensitive), keep the Vercel one. Remove duplicates by `id`.
3. **Cross-folder rule.** Already applied in the Drive adapter.
4. **Sort** each status group by `date` descending, with `id` ascending as tie-breaker. Invalid dates sort last.
5. **Slice** the first three of each group.

Item ids: `github:<repo full name>`, `vercel:<project id>`, `drive:<file id>`, `blog:<post url>`.

### Blurb step

Inside `runPipeline`, after ranking, for each of the six items:

1. Private items and items of type `writing` get no `blurb`.
2. Public GitHub items use the first line of the latest commit message.
3. Blog items use the post excerpt (`sourceText`).
4. Vercel items get no `blurb`.
5. The text goes through `cleanBlurb`. An empty result means no `blurb`.

Internal fields (`sourceText`, `repo`, `thumbnailLink`) are removed before the snapshot is written.

### Preview route

```js
// app/api/preview/[id]/route.js  (lib/portfolio/previewHandler.js)
GET /api/preview/<file id>
```

- The id must match `^[A-Za-z0-9_-]{10,100}$`.
- It is served only when `drive:<id>` is a finished Drive item in the current snapshot's `fresh` list, so WIP documents are never served.
- The stored object is `{ contentType, base64 }` under `portfolio_preview:<id>`, with `contentType` limited to png, jpeg, gif and webp.
- Any other case returns `404`.

### Text and URL cleaning

```js
cleanBlurb(text)  // strips markdown and control characters, replaces em and en dashes, keeps one sentence, max 120 characters
safeImageSrc(v)   // https URL or /api/preview/<id> path, else undefined
truncate(text, n) // cuts to n characters, no trailing partial surrogate pair
safeUrl(value)    // returns the URL string if it parses and its protocol is http: or https:, else undefined
```

`safeUrl` is used in the adapters, again in `parsePortfolioResponse`, and again at render time.

### Store

```js
// lib/portfolio/store.js
readSnapshot()            // kv.get("portfolio_pipeline") or null
writeSnapshot(snapshot)   // kv.set("portfolio_pipeline", snapshot)
writePreview(id, p)       // kv.set("portfolio_preview:<id>", p)
readPreview(id)           // kv.get("portfolio_preview:<id>") or null
```

The store uses the same `@vercel/kv` client as `stickyNotes`.

### Page: `desktopDailyGrind.js`

```js
"use client";
export default function DesktopDailyGrind() {
  // state: { fresh: [], works: [] }, initial empty
  // effect: fetch(`/api/portfolio${sampleQuery}`, { signal }) once
  //         -> parsePortfolioResponse(json) -> setState
  //         on any failure -> leave state empty
}
```

- `sampleQuery` is read from `window.location.search` inside the effect, and is non-empty only when `process.env.NODE_ENV === "development"` and the page URL has `sample`.
- `parsePortfolioResponse(json)` returns `{ fresh, works }`. It checks the shape, keeps at most three items per row, keeps only known fields, and removes any `url` or `image` that fails `safeUrl`. Any shape error returns two empty arrays.
- All text is rendered as React text nodes. No `dangerouslySetInnerHTML`.

Layout:

```jsx
<div style={{ width: "100vw", height: "100vh", display: "grid", placeItems: "center" }}>
  <div style={{ position: "relative", width: "min(100vw, 150vh)", aspectRatio: "3 / 2",
                containerType: "inline-size" }}>
    <img src="/DailyGrind.png" alt="The Daily Grind" style={{ width: "100%", height: "100%" }} />
    {fresh.map((item, i) => <FreshCard key={item.id} item={item} slot={SLOTS.fresh[i]} />)}
    {works.map((item, i) => <WorksNote key={item.id} item={item} slot={SLOTS.works[i]} />)}
  </div>
</div>
```

- `slots.js` stores each rectangle in pixels of the 1536 × 1024 artwork. A helper converts them to `left`, `top`, `width` and `height` percentages.
- Text uses `font-size` in `cqw` units, `overflow: hidden`, and a line clamp, so it never leaves its rectangle (requirement 12).
- The container's `aspect-ratio` plus `min(100vw, 150vh)` fits the 3:2 artwork in the viewport without cropping.

Slot rectangles (pixels in the 1536 × 1024 artwork, read from the current image):

| Slot | Image area (x, y, w, h) | Text area (x, y, w, h) | READ button (x, y, w, h) |
| --- | --- | --- | --- |
| Fresh 1 | 158, 662, 147, 108 | 158, 775, 147, 72 | 156, 850, 82, 30 |
| Fresh 2 | 353, 668, 150, 104 | 353, 778, 150, 70 | 352, 854, 82, 26 |
| Fresh 3 | 553, 666, 147, 106 | 553, 778, 147, 70 | 552, 856, 82, 26 |

| Slot | Image area (x, y, w, h) | Text area (x, y, w, h) |
| --- | --- | --- |
| Works 1 (brewing…) | 840, 228, 133, 114 | 838, 350, 140, 88 |
| Works 2 (simmering…) | 1037, 233, 130, 112 | 1032, 355, 143, 88 |
| Works 3 (steeping…) | 1230, 230, 135, 115 | 1224, 352, 150, 88 |

These are starting values measured from the image. Adjust them in `slots.js` while checking with `?sample=full`. The brewing, simmering and steeping labels and the READ buttons are part of the artwork, so the page only adds an invisible link over each READ button and does not redraw them.

Card behavior:

- **Fresh card:** image (when `image` is a valid URL), title, blurb. When `url` is valid, the READ rectangle is an `<a target="_blank" rel="noopener noreferrer" aria-label="Read {title}">`.
- **Works note:** title, blurb (when present). When `url` is valid, the whole note is the link. No `url` means no link element.
- While the request is pending, after a failure, or for missing items, the slot renders nothing and the artwork shows through.

### Development triggers

- **Sample data.** `sample.js` exports `getSample(kind)` for `full`, `partial` and `empty`. The `full` sample covers a finished item without `image`, a 120-character blurb, a very long title, a WIP item without `url`, and a WIP item with only `title` and `date`.
- **Dry run.** `/api/refresh?dryRun=1` with the secret runs the real adapters and returns the result without writing to KV and without fetching previews.
- Local use: put the tokens in `.env`, run `next dev`, then `curl -H "Authorization: Bearer $CRON_SECRET" "http://localhost:3000/api/refresh?dryRun=1"`.

### Configuration

`vercel.json`:

```json
{
  "crons": [{ "path": "/api/refresh", "schedule": "0 8 * * *" }]
}
```

`08:00 UTC` is 12 AM Pacific Standard Time and 1 AM Pacific Daylight Time. Vercel sends `Authorization: Bearer $CRON_SECRET` on cron calls when `CRON_SECRET` is set ([Vercel docs](https://vercel.com/docs/cron-jobs/manage-cron-jobs)).

Environment variables (all server-side, none with `NEXT_PUBLIC_`):

| Variable | Used by |
| --- | --- |
| `CRON_SECRET` | Refresh_Route auth |
| `GITHUB_TOKEN` | GitHub adapter, read-only fine-grained token with Metadata and Contents read |
| `VERCEL_TOKEN`, `VERCEL_TEAM_ID` (optional) | Vercel adapter |
| `GOOGLE_CLIENT_EMAIL`, `GOOGLE_PRIVATE_KEY` | Drive adapter |
| `GOOGLE_DRIVE_WIP_FOLDER_ID`, `GOOGLE_DRIVE_PORTFOLIO_FOLDER_ID` | Drive adapter |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Already present |

New packages: `@googleapis/drive`, `cheerio`. Dev packages: `vitest`, `fast-check`.

## Data Models

```js
/** @typedef {"code" | "blog" | "writing"} ItemType */
/** @typedef {"finished" | "wip"} ItemStatus */
/** @typedef {"github" | "vercel" | "drive" | "blog"} ItemSource */

/**
 * @typedef {Object} PortfolioItem
 * @property {string} id         "<source>:<source identifier>"
 * @property {string} title
 * @property {ItemType} type
 * @property {ItemStatus} status
 * @property {string} date       ISO 8601 UTC
 * @property {ItemSource} source
 * @property {string} [url]      http or https only; absent for private repositories
 * @property {string} [blurb]    at most 120 characters, plain text
 * @property {string} [image]    https URL or /api/preview/<id>
 * @property {true} [private]     present only when true: private repository or WIP Drive document
 */

/** @typedef {Object} Snapshot
 *  @property {PortfolioItem[]} fresh   at most 3, all status "finished", newest first
 *  @property {PortfolioItem[]} works   at most 3, all status "wip", newest first
 *  @property {string | null} updatedAt
 */

/** Candidate = PortfolioItem & { sourceText?: string, repo?: string, thumbnailLink?: string }  (internal, never stored) */
/** PreviewRecord = { contentType: "image/png" | "image/jpeg" | "image/gif" | "image/webp", base64: string } */
```

KV keys: `portfolio_pipeline` (Snapshot), `portfolio_preview:<file id>` (PreviewRecord).

Source-to-item mapping:

| Source | type | status | date | url | blurb |
| --- | --- | --- | --- | --- | --- |
| GitHub public | `code` | `wip` | latest commit author date | repository URL | first line of commit message |
| GitHub private | `code` | `wip` | `pushed_at` | none | none (`private: true`) |
| Vercel | `code` | `finished` | latest production deployment `createdAt` | `https://` + production alias | none |
| Drive WIP folder | `writing` | `wip` | `modifiedTime` | none | none (`private: true`) |
| Drive Portfolio folder | `writing` | `finished` | `modifiedTime` | `webViewLink` | none |
| Blog | `blog` | `finished` | post publish date | post URL | cleaned excerpt |

## Error Handling

| Failure | Behavior |
| --- | --- |
| `CRON_SECRET` unset | 500, no adapter called |
| Wrong or missing `Authorization` | 401, no adapter called |
| One source throws or times out | Marked `failed`, its items taken from the previous snapshot, the run continues |
| Vercel project linked to a repo whose privacy is unknown (GitHub failed) | The project is omitted from that run, and the finished slots fill from other items |
| All four sources fail | 502, store untouched |
| KV write fails | 500, previous snapshot stays readable |
| Preview fetch fails | The item has no `image` and the run continues |
| Preview id not in the current `fresh` list, malformed, or not stored | `/api/preview/<id>` returns 404 |
| Public repo commit lookup fails | Item kept with `pushed_at` date and no blurb |
| Blog yields zero posts | Source `failed` |
| KV read fails in Read_Route | 500 with a generic message |
| Empty KV in Read_Route | 200 with empty arrays |
| Page fetch fails or response has the wrong shape | Both rows render empty over the artwork |
| `url` or `image` not http(s) | Field is removed, the card renders without link or image |

Logging: server logs include the source name and error message only. They never include tokens, `Authorization` headers, or any private repository detail other than its name.

## Testing Strategy

Tooling: `vitest` as the runner and `fast-check` for property tests, each property with at least 100 runs. Both are new dev dependencies and need an `npm test` script (`vitest --run`). Property-based testing fits the ranking, de-duplication, privacy, cleaning and parsing logic, because those are pure functions with large input spaces.

Other test types:

- **Example tests** for each adapter's mapping, using saved fixtures: a GitHub repo list with public, private, archived, forked and `hide` repos, a Vercel projects response, a Drive file list, a blog Atom feed, and a blog HTML page.
- **Example tests** for `isAuthorized` and for the Refresh_Route status codes (401, 500, 502, 200).
- **Integration tests** for `runPipeline` with fake adapters and an in-memory store, covering one source failing, all failing, and a store write failure. Include a run that checks blog excerpts become cleaned blurbs, Vercel items have none, and no blurb contains a dash.
- **Component tests** for the page with `@testing-library/react` and a mocked `fetch`: empty, partial, full, failed request, bad shape, and a link element present only when a valid `url` exists. UI layout is checked by eye with `?sample=full`, `?sample=partial` and `?sample=empty`, because pixel alignment against the artwork cannot be asserted reliably in code.
- **Smoke checks**: `vercel.json` contains the cron entry with `0 8 * * *` and path `/api/refresh`, `.gitignore` still contains `.env`, and the Read_Route and page modules do not import the Refresh_Route or any adapter.
- **Manual pre-launch check:** run the `dryRun` call locally, compare it with your accounts, then deploy and call the refresh route once with the secret.

## Correctness Properties

A property is a statement that holds for every input in a described set. Each property below maps to exactly one `fast-check` test with at least 100 runs, tagged `Feature: daily-grind-content-pipeline, Property N`.

### Property 1: Authorization accepts exactly the matching bearer secret

*For any* configured secret string `s` and any `Authorization` header value `h` (including missing), `isAuthorized(h, s)` is true if and only if `s` is non-empty and `h` equals `"Bearer " + s`. *For any* unauthorized request, including one with `dryRun=1`, the fake adapters receive zero calls.

**Validates: Requirements 1.2, 1.3, 15.11**

### Property 2: GitHub candidates are the five newest eligible repositories, mapped correctly

*For any* list of repositories with random `pushed_at`, `archived`, `fork`, `private` and `topics` values, the GitHub adapter returns candidates that are exactly the first five, by `pushed_at` descending, of the repositories that are not archived, not forks and lack the `hide` topic. Every candidate has `status: "wip"` and `type: "code"`. *For any* public candidate, `title` is the repository name, `url` is its `html_url`, `blurb` is the first line of the latest commit message, and `date` is the commit author date.

**Validates: Requirements 2.2, 2.3, 2.7**

### Property 3: Private repositories expose only a name and a push time

*For any* list of repositories, every candidate built from a private repository has `title` equal to the repository name, `date` equal to its `pushed_at` converted to ISO, and no `url`, `blurb`, `image` or `sourceText`. The adapter issues no request for the commits or description of a private repository. The saved snapshot item for it contains no other keys than `id`, `title`, `type`, `status`, `date`, `source` and `private`.

**Validates: Requirements 2.4, 2.5, 14.3**

### Property 4: A private repository never reaches Fresh off the Press

*For any* set of candidates and any set of private repository names, no item in `fresh` is built from a private repository. This includes a Vercel project whose linked repository is private, which appears only as a name-only item in `works`.

**Validates: Requirements 2.6, 3.6**

### Property 5: Vercel projects map to finished code items

*For any* list of Vercel projects, the adapter returns one candidate for each project whose production deployment is `READY`, and none for the others. Each candidate has `status: "finished"`, `type: "code"`, `title` equal to the project name, `date` equal to the production deployment's `createdAt` as ISO, and a `url` that starts with `https://`.

**Validates: Requirements 3.2, 3.3, 3.4**

### Property 6: A deployed repository appears once, as the Vercel item

*For any* candidate list in which a Vercel candidate and a GitHub candidate share a repository name (compared case-insensitively), the output of `buildSnapshot` contains the Vercel item and not the GitHub item. *For any* candidate list, the ids in the output are unique.

**Validates: Requirements 3.5, 6.3**

### Property 7: Drive files map by folder, and a file in both folders is finished

*For any* two lists of Drive files, every file from the WIP folder maps to a `wip` writing item and every file from the Portfolio folder maps to a `finished` writing item, with `title` equal to the file name and `date` equal to `modifiedTime`. Finished items have `url` equal to `webViewLink`; WIP items have no `url`. *For any* file id present in both lists, the output contains one item for it and its status is `finished`.

**Validates: Requirements 4.2, 4.3, 4.4, 4.5**

### Property 8: Blog entries survive an Atom round trip

*For any* list of generated blog entries (title, relative or absolute link, publish date, optional image), serializing them to Atom XML and parsing the result returns the five newest entries with the same titles, absolute URLs, dates and images.

**Validates: Requirements 5.2, 5.3**

### Property 9: Timestamps normalize to the same instant in UTC

*For any* valid instant given as epoch milliseconds, an ISO string with `Z`, or an ISO string with a numeric offset, `toIsoUtc` returns an ISO 8601 UTC string whose parsed time equals the original instant.

**Validates: Requirements 6.1**

### Property 10: Ranking equals a reference sort, and input order does not matter

*For any* candidate list, `buildSnapshot` returns `fresh` equal to the first three `finished` candidates and `works` equal to the first three `wip` candidates, each sorted by `date` descending with `id` ascending as the tie-breaker. The lengths are `min(3, count)` per status. Shuffling the input never changes the output. Items from every source take part in the same sort.

**Validates: Requirements 6.2, 6.4, 6.5, 6.6, 6.7**

Properties 11, 12, 13 and 15 covered AI blurbs and the blurb cache, which no longer exist. Their numbers are skipped so the other numbers stay stable.

### Property 14: Cleaned blurbs are plain text of at most 120 characters

*For any* string, `cleanBlurb` returns a string of at most 120 characters that contains no control characters and none of the markdown markers `*`, `_`, `` ` ``, `#`, `[`, `]`, no em or en dashes, no run of two or more whitespace characters, and at most one sentence.

**Validates: Requirements 7.4**

### Property 16: A failing source is replaced by its previous items

*For any* previous snapshot, any subset of failing sources, and any new items from the other sources, the pipeline completes, and the resulting snapshot equals `buildSnapshot` applied to the new items of the successful sources plus the items in the previous snapshot whose `source` is a failed source. The response lists each failed source as `failed`.

**Validates: Requirements 8.2, 8.3**

### Property 17: Logs never contain secrets or private details

*For any* generated token, authorization header value, private repository description and private commit message, the text captured from server logs during a failing run contains none of them.

**Validates: Requirements 8.6**

### Property 18: The read response contains only known item fields

*For any* stored snapshot whose items carry extra keys, the Read_Route response items contain only the keys `id`, `title`, `type`, `status`, `date`, `source`, `url`, `blurb`, `image` and `private`, and `private` is present only when it is the boolean true.

**Validates: Requirements 9.6, 14.2, 16.8**

### Property 19: Only http and https URLs survive

*For any* string, `safeUrl` returns a value if and only if the string parses as a URL with the protocol `http:` or `https:`. Otherwise it returns `undefined`.

**Validates: Requirements 10.7**

### Property 20: The page parser never throws and returns at most three valid items per row

*For any* JSON value, `parsePortfolioResponse` does not throw. It returns two arrays, each with at most three items, each item with a string `title`, and any `url` or `image` that passes `safeUrl`. When the value is not an object with array fields `fresh` and `works`, it returns two empty arrays.

**Validates: Requirements 13.4**

### Property 21: Slot percentages round trip to the original pixels

*For any* rectangle that lies inside the 1536 × 1024 desktop artwork or the 365 × 675 mobile artwork, converting it to percentages gives values between 0 and 100, and converting those back to pixels returns the original rectangle within 0.01 pixel.

**Validates: Requirements 12.2, 17.2**

### Property 22: The sample query is ignored outside development

*For any* `sample` query value and any `NODE_ENV` other than `development`, the Read_Route response equals the stored snapshot (or the empty snapshot when none is stored).

**Validates: Requirements 15.5**

### Property 23: A dry run has no side effects

*For any* set of candidates, a pipeline run with `dryRun: true` makes zero store writes and zero preview fetches, and returns the same `fresh` and `works` ranking that a normal run would choose.

**Validates: Requirements 15.10**

## Requirement Coverage

| Requirement | Covered by |
| --- | --- |
| 1 | Properties 1; example tests for 1.4 and 1.8; smoke checks for 1.1, 1.5, 1.7; Vercel cron behavior (1.6) checked after the first deploy |
| 2 | Properties 2, 3, 4; example test for 2.1 |
| 3 | Properties 4, 5, 6; example test for 3.1 |
| 4 | Property 7; example tests for 4.1 and 4.6 |
| 5 | Property 8; example tests for 5.1; edge-case test for 5.4 |
| 6 | Properties 6, 9, 10 |
| 7 | Property 14; integration test for blurb rules 7.1 to 7.5 |
| 8 | Properties 16, 17; integration tests for 8.1, 8.4, 8.5 |
| 9 | Property 18; example tests for 9.2 and 9.4; edge-case test for 9.3; smoke checks for 9.1 and 9.5 |
| 10 | Property 19; component tests for 10.1 to 10.6 |
| 11 | Component tests for 11.1 to 11.6 |
| 12 | Property 21; visual check for 12.1, 12.3, 12.4 |
| 13 | Property 20; component tests for 13.1 to 13.3 |
| 14 | Properties 3, 17, 18; smoke checks for 14.1, 14.4, 14.5 |
| 15 | Properties 22, 23; example tests for 15.1 to 15.4, 15.6 to 15.9 |
| 16 | Example tests in `previews.test.js` for 16.1 to 16.9; component tests for 16.10 to 16.14 |
| 17 | Component tests in `mobilePages.component.test.jsx` for 17.1, 17.3 to 17.5, 17.7 to 17.13; Property 21 extended to the mobile slots for 17.2; visual check on a phone-sized window for layout |

## Mobile Pages

Each `app/<page>/page.js` already picks the mobile component when the window is narrower than 768 pixels. Only the four mobile components change.

### Shared pieces

- `lib/portfolio/usePortfolio.js`: a hook that holds the fetch-and-parse logic now inside `desktopDailyGrind.js` (one request, `AbortController`, development-only `sample` forwarding, `parsePortfolioResponse`). Both Daily Grind components use it.
- The card components (`FreshCard`, `WorksNote`, `CardImage`, the incognito icon, title scaling, link styles) move to `app/dailygrind/cards.js` and take a slot set as a prop, so desktop and mobile render the same way.
- `lib/portfolio/mobileSlots.js`: rectangles measured from the pixels of `DailyGrindMobile.png` (365 × 675), with the same shape as `SLOTS`, plus `breakingNewsPhoto`, `breakingNews`, `editorialPhoto` (with `rotate`) and `editorial`. `toPercent` takes the artwork size as an argument so it serves both slot sets.

### Daily Grind (mobile)

- The artwork box is `width: 100vw` (capped at 480 pixels) with `aspect-ratio: 365 / 675` and `container-type: inline-size`, so `cqw` sizes scale with the phone width. The page scrolls vertically when the artwork is taller than the screen.
- Fresh cards and Works notes come from `cards.js`, positioned with `MOBILE_SLOTS`. Links stay on the READ buttons and on the brewing/simmering/steeping labels.
- The mobile page does not show card blurbs: it passes `showBlurb={false}` to `FreshCard` and `WorksNote`, which then omit the blurb element and lay the title out as if the item had no blurb (4-line limit on Fresh cards, `FitText` fitting the title alone). `showBlurb` defaults to `true`, so desktop is unchanged.
- Breaking News: an inline SVG of a paper airplane with a dashed flight path and small hearts, in the text color, fills the photo. The headline fits on the ruled lines with `useFitText`.
- Author's Editorial: `Newspaper.jpeg` with `object-fit: contain`, rotated to match the measured photo, and `EDITORIAL_TEXT` fitted to the measured ruled lines. Both constants are imported from the desktop component so they stay in one place.

### Menu (mobile)

- `MenuMobile.png` fills a fixed, full-screen layer (`object-fit: cover`, no scroll).
- A scroll container is positioned over the frame's inner border, measured from the artwork, with `overflow-y: auto` and the scrollbar hidden. It holds the same `menuData` as desktop, stacked in one column with the existing `menu-title`, `menu-subtitle`, `menu-link` and `menu-description` classes at smaller sizes.
- `menuData` and the secret-code handler move to `app/menu/menuData.js` so desktop and mobile share them.

### Current Read (mobile)

- `CurrentReadMobile.png` at 365 × 675, scaled to the window width.
- A transparent link over the book (measured from the artwork) opens `NEXT_PUBLIC_CURRENT_READ`.
- `NEXT_PUBLIC_CURRENT_READ_QUOTE` is shown as plain text in one absolutely positioned `<div>` with `white-space: pre-line`, so its line breaks are preserved. There is no splitting, fitting, or notes; position and size are simple placeholder styles to edit.

### Journal (mobile)

- The page reuses the existing note logic (fetch, device id, post, errors). That logic moves to `app/journal/useStickyNotes.js` so desktop and mobile share it.
- `JournalBack.png` renders at the screen height inside a horizontally scrolling container, like `mobileCafe.js`. The listed notes and pinned notes are absolutely positioned inside the image box with the same percentages as desktop, and with font sizes in units of the image height so they scale with it.
- The Note_Form and the home button sit in a `position: fixed` bar at the top of the screen, outside the scroll container, with a cream background and a high `z-index`, so they stay put while the image scrolls. Errors show under the bar.
