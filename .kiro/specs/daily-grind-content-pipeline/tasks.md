# Implementation Plan: Daily Grind Content Pipeline

## Overview

The code is plain JavaScript (ES modules) in a Next.js App Router project. Pure logic goes in `lib/portfolio/`, tests go in `lib/portfolio/__tests__/`, and the routes and page use that logic. All tasks, including tests, are required.

## Tasks

- [x] 1. Project setup
  - [x] 1.1 Install dependencies and test tooling
    - Add `@googleapis/drive`, `ai` and `cheerio` as dependencies, and `vitest` and `fast-check` as dev dependencies.
    - Add a `test` script (`vitest --run`) and a `vitest.config.mjs` that includes `lib/**/__tests__/**/*.test.js`.
    - _Requirements: 14.1_
  - [x] 1.2 Add the cron entry
    - Create `vercel.json` with one cron: path `/api/refresh`, schedule `0 8 * * *`.
    - _Requirements: 1.5, 1.6_
  - [x] 1.3 Capture blog fixtures
    - Fetch `https://spundhann.com/pages/blog` and find the blog's Atom feed URL (a `<link rel="alternate" type="application/atom+xml">` or `/blogs/<handle>.atom`).
    - Save the page HTML and the Atom XML under `lib/portfolio/__tests__/fixtures/` and note the post selectors found in the HTML.
    - _Requirements: 5.1, 5.3_

- [x] 2. Core text and time utilities
  - [x] 2.1 Implement `lib/portfolio/sanitize.js` and `toIsoUtc`
    - Export `cleanBlurb`, `truncate`, `safeUrl` and `toIsoUtc` as specified in the design.
    - `cleanBlurb` strips markdown markers and control characters, collapses whitespace and caps at 120 characters.
    - `safeUrl` returns the URL only for `http:` and `https:`.
    - _Requirements: 6.1, 7.8, 10.7_
  - [x] 2.2 Write property test for `cleanBlurb`
    - **Property 14: Cleaned blurbs are plain text of at most 120 characters**
    - **Validates: Requirements 7.8**
  - [x] 2.3 Write property test for `safeUrl`
    - **Property 19: Only http and https URLs survive**
    - **Validates: Requirements 10.7**
  - [x] 2.4 Write property test for `toIsoUtc`
    - **Property 9: Timestamps normalize to the same instant in UTC**
    - **Validates: Requirements 6.1**

- [x] 3. Merge, rank and slice
  - [x] 3.1 Implement `lib/portfolio/rank.js` with `buildSnapshot`
    - Apply the private-repository rule, repository de-duplication (Vercel wins), id de-duplication, the date and id sort, and the slice to three per status.
    - Treat invalid dates as the oldest.
    - _Requirements: 2.6, 3.5, 3.6, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7_
  - [x] 3.2 Write property test for ranking
    - **Property 10: Ranking equals a reference sort, and input order does not matter**
    - **Validates: Requirements 6.2, 6.4, 6.5, 6.6, 6.7**
  - [x] 3.3 Write property test for de-duplication
    - **Property 6: A deployed repository appears once, as the Vercel item**
    - **Validates: Requirements 3.5, 6.3**
  - [x] 3.4 Write property test for the private-repository rule
    - **Property 4: A private repository never reaches Fresh off the Press**
    - **Validates: Requirements 2.6, 3.6**

- [x] 4. Source adapters
  - [x] 4.1 Implement `lib/portfolio/sources/github.js`
    - Request the user's repositories sorted by push, apply the archived, fork and `hide` filters, keep the five newest, and return the `repoIndex` of names to `private`.
    - For public repositories request the latest commit. For private repositories make no further request and set only `title`, `date` and the fixed fields.
    - Use a 10-second timeout and the read-only token from `GITHUB_TOKEN`.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.7, 14.1, 14.5_
  - [x] 4.2 Write property test for GitHub repository selection and mapping
    - **Property 2: GitHub candidates are the five newest eligible repositories, mapped correctly**
    - **Validates: Requirements 2.2, 2.3, 2.7**
  - [x] 4.3 Write property test for private repository handling
    - **Property 3: Private repositories expose only a name and a push time**
    - **Validates: Requirements 2.4, 2.5, 14.3**
  - [x] 4.4 Implement `lib/portfolio/sources/vercel.js`
    - Request projects (with `teamId` when `VERCEL_TEAM_ID` is set) and keep those whose production deployment is `READY`.
    - Map `title`, `date` (deployment `createdAt` to ISO), `https://` production alias as `url`, and the internal `repo` (Git link repo, else project name).
    - Handle a missing `targets.production` as "not deployed".
    - _Requirements: 3.1, 3.2, 3.3, 3.4_
  - [x] 4.5 Write property test for Vercel mapping
    - **Property 5: Vercel projects map to finished code items**
    - **Validates: Requirements 3.2, 3.3, 3.4**
  - [x] 4.6 Implement `lib/portfolio/sources/drive.js`
    - Authenticate with the service account using the `drive.readonly` scope.
    - List each folder (native Google Docs only, `modifiedTime desc`, five files), map by folder, and keep a file found in both folders only as finished.
    - Request no file content and set no blurb.
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 14.5_
  - [x] 4.7 Write property test for Drive mapping
    - **Property 7: Drive files map by folder, and a file in both folders is finished**
    - **Validates: Requirements 4.2, 4.3, 4.4, 4.5**
  - [x] 4.8 Implement `lib/portfolio/sources/blog.js`
    - Find the Atom feed from the blog page, parse it with `cheerio` in XML mode, and fall back to parsing the page HTML using the selectors found in task 1.3.
    - Return the five newest posts with absolute `url`, ISO `date`, optional `image`, and `sourceText` from the summary with HTML removed.
    - Throw when no posts are parsed.
    - _Requirements: 5.1, 5.2, 5.3, 5.4_
  - [x] 4.9 Write property test for the Atom round trip
    - **Property 8: Blog entries survive an Atom round trip**
    - **Validates: Requirements 5.2, 5.3**
  - [x] 4.10 Write example tests for the adapters
    - Check the request URLs and headers for GitHub and Vercel with a mocked `fetch`.
    - Check the Drive client is called only with `files.list`.
    - Check the blog parser against the saved Atom and HTML fixtures, and that empty input throws.
    - _Requirements: 2.1, 3.1, 4.1, 4.6, 5.1, 5.4_

- [x] 5. Checkpoint: utilities, ranking and adapters
  - Run `npm test` and make sure every test passes. Ask the user if questions come up.

- [x] 6. Blurbs and storage
  - [x] 6.1 Implement `lib/portfolio/store.js`
    - Export `readSnapshot`, `writeSnapshot`, `readBlurbCache` and `writeBlurbCache` using `@vercel/kv` and the keys `portfolio_pipeline` and `portfolio_blurbs_cache`.
    - Cap the blurb cache at 500 entries, dropping the oldest first.
    - _Requirements: 7.4, 8.1_
  - [x] 6.2 Implement `lib/portfolio/blurbs.js`
    - Export `applyBlurbs(items, { cache, generateBlurb, dryRun })` following the cache, AI, excerpt order.
    - Skip `writing` items, private-repository items and items that already have a blurb.
    - Build the prompt with a fixed system message and the source text inside a delimited block of the user message.
    - Export a `createGenerator()` that uses `generateText` with the model from `AI_MODEL`, or returns `null` when `AI_MODEL` is unset.
    - _Requirements: 4.7, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 7.10_
  - [x] 6.3 Write property test for the AI input restriction
    - **Property 11: Only public blog and Vercel text reaches the AI**
    - **Validates: Requirements 4.7, 7.2, 7.3**
  - [x] 6.4 Write property test for the blurb cache
    - **Property 12: The blurb cache prevents repeat calls**
    - **Validates: Requirements 7.5, 7.6**
  - [x] 6.5 Write property test for the fallback
    - **Property 13: Generator failure falls back to the excerpt**
    - **Validates: Requirements 7.7**
  - [x] 6.6 Write property test for prompt isolation
    - **Property 15: Source text never alters the AI instruction**
    - **Validates: Requirements 7.9**

- [x] 7. Pipeline
  - [x] 7.1 Implement `lib/portfolio/pipeline.js`
    - Implement `runPipeline(deps, { dryRun })`: load the previous snapshot, run the four sources with `Promise.allSettled`, take items for failed sources from the previous snapshot, call `buildSnapshot`, apply blurbs, and write the snapshot and cache unless it is a dry run.
    - Omit Vercel projects whose repository privacy is unknown because the GitHub source failed.
    - Return per-source `ok` or `failed`, and signal when every source failed so the route can answer 502.
    - Log only source names and error messages.
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.6, 15.10_
  - [x] 7.2 Write property test for failed-source reuse
    - **Property 16: A failing source is replaced by its previous items**
    - **Validates: Requirements 8.2, 8.3**
  - [x] 7.3 Write property test for dry runs
    - **Property 23: A dry run has no side effects**
    - **Validates: Requirements 15.10**
  - [x] 7.4 Write property test for log content
    - **Property 17: Logs never contain secrets or private details**
    - **Validates: Requirements 8.6**
  - [x] 7.5 Write integration tests for the pipeline
    - With fake adapters and an in-memory store, cover a normal run, all sources failing (store untouched), a store write failure, a throwing AI fake, and the cache key and snapshot shape in the store.
    - _Requirements: 7.4, 8.1, 8.4, 8.5_

- [x] 8. Routes
  - [x] 8.1 Implement `lib/portfolio/auth.js` and `app/api/refresh/route.js`
    - `isAuthorized` compares SHA-256 digests with `crypto.timingSafeEqual`.
    - The route returns 500 when `CRON_SECRET` is unset, 401 when the header does not match, and calls no adapter in either case.
    - Read `dryRun=1`, run the pipeline with the real adapters, and return 200 with source results (plus `fresh` and `works` for a dry run), 502 when all sources fail, and 500 when the store write fails.
    - Set `runtime = "nodejs"`, `dynamic = "force-dynamic"` and `maxDuration = 60`.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.8, 8.4, 8.5, 15.9, 15.11_
  - [x] 8.2 Implement `lib/portfolio/sample.js` and `app/api/portfolio/route.js`
    - Build the `full`, `partial` and `empty` samples, including the edge items listed in the design.
    - The route returns a sample only when `NODE_ENV === "development"` and `sample` is one of the three values. Otherwise it reads the snapshot, returns empty arrays when none exists, whitelists item fields, and answers 500 with a generic message on a KV error.
    - Use `Cache-Control: no-store`. Never write a sample to the store.
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 14.2, 15.1, 15.2, 15.3, 15.4, 15.5, 15.8_
  - [x] 8.3 Write property test for authorization
    - **Property 1: Authorization accepts exactly the matching bearer secret**
    - **Validates: Requirements 1.2, 1.3, 15.11**
  - [x] 8.4 Write property test for the read response fields
    - **Property 18: The read response contains only known item fields**
    - **Validates: Requirements 9.6, 14.2**
  - [x] 8.5 Write property test for the sample gate
    - **Property 22: The sample query is ignored outside development**
    - **Validates: Requirements 15.5**
  - [x] 8.6 Write example tests for the routes
    - Cover 500 without a secret, 200 with per-source results, 200 for a dry run with the arrays, an empty store, a snapshot read, a KV read error, and the three sample sizes.
    - _Requirements: 1.4, 1.8, 9.2, 9.3, 9.4, 15.1, 15.2, 15.3, 15.4, 15.8, 15.9_

- [x] 9. Checkpoint: backend complete
  - Run `npm test` and make sure every test passes. Ask the user to run the `dryRun` call locally with their tokens if questions come up.

- [x] 10. Daily Grind page
  - [x] 10.1 Implement `lib/portfolio/slots.js`
    - Store the pixel rectangles from the design for the three Fresh image, text and READ areas and the three Works image and text areas.
    - Export `toPercent(rect)` that converts a rectangle in the 1536 × 1024 artwork to percentage `left`, `top`, `width` and `height`.
    - _Requirements: 12.2_
  - [x] 10.2 Write property test for slot conversion
    - **Property 21: Slot percentages round trip to the original pixels**
    - **Validates: Requirements 12.2**
  - [x] 10.3 Implement `lib/portfolio/parse.js`
    - Export `parsePortfolioResponse(json)` that never throws, keeps at most three valid items per row, keeps only known fields, removes `url` and `image` values that fail `safeUrl`, and returns empty rows for a wrong shape.
    - _Requirements: 10.7, 13.4_
  - [x] 10.4 Write property test for response parsing
    - **Property 20: The page parser never throws and returns at most three valid items per row**
    - **Validates: Requirements 13.4**
  - [x] 10.5 Rewrite `app/dailygrind/desktopDailyGrind.js`
    - Make it a client component that fetches `/api/portfolio` once with an `AbortController`, forwards `sample` from `window.location.search` only when `NODE_ENV === "development"`, and parses the result with `parsePortfolioResponse`.
    - Render the artwork in a `min(100vw, 150vh)` box with a 3:2 aspect ratio and `container-type: inline-size`, then place the Fresh cards and Works notes using `slots.js` percentages and `cqw` font sizes with clipping and line clamps.
    - Render text as plain text nodes. Add the READ link over the READ button only when `url` is valid, and make a Works note a link only when `url` is valid. Do not draw labels, and render nothing for empty slots.
    - Leave `mobileDailyGrind.js` and `page.js` unchanged.
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 12.1, 12.2, 12.3, 12.4, 13.1, 13.2, 13.3, 13.4, 15.6, 15.7_
  - [x] 10.6 Write component tests for the page
    - Install `@testing-library/react` and `jsdom` as dev dependencies if needed.
    - With a mocked `fetch`, cover pending, failed, wrong-shape, partial and full responses; link presence with and without `url`; plain-text rendering of HTML-like strings; ordering; the absence of brewing, simmering and steeping text; and `sample` forwarding in and outside development.
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 13.1, 13.2, 13.3, 15.6, 15.7_

- [x] 11. Setup notes and smoke checks
  - [x] 11.1 Add `.env.example` and README setup notes
    - List every environment variable from the design with no values, mark them server-side, and note the read-only token scopes.
    - Describe the one-time setup: share both Drive folders with the service account email, tag any repository you want hidden with the `hide` topic, set the secrets in Vercel, and call `/api/refresh` once with the secret after the first deploy.
    - Describe the local checks: `/dailygrind?sample=full` and the `dryRun` curl command.
    - _Requirements: 14.1, 14.5, 15.1, 15.9_
  - [x] 11.2 Write smoke tests
    - Check `vercel.json` has the cron entry, `.gitignore` still excludes `.env`, no file under `lib/portfolio` or the routes reads a `NEXT_PUBLIC_` variable for a secret, and neither the page, `parse.js` nor the Read_Route imports the Refresh_Route or an adapter.
    - _Requirements: 1.5, 1.7, 9.5, 14.1, 14.4_

- [x] 12. Final checkpoint
  - Run `npm test` and `npm run lint`, and confirm every test passes. Ask the user to check the page with `?sample=full`, `?sample=partial` and `?sample=empty` for slot alignment.

- [x] 13. Mobile pages
  - [x] 13.1 Extract shared Daily Grind pieces
    - Move the fetch-and-parse logic from `desktopDailyGrind.js` into `lib/portfolio/usePortfolio.js`.
    - Move `FreshCard`, `WorksNote`, `CardImage`, the incognito icon, title scaling and link styles into `app/dailygrind/cards.js`, taking the slot set as a prop.
    - Make `toPercent` accept the artwork size, defaulting to 1536 × 1024. Keep the desktop page's output and all existing tests unchanged.
    - _Requirements: 17.3_
  - [x] 13.2 Build the mobile Daily Grind page
    - Measure `DailyGrindMobile.png` from pixels and write `lib/portfolio/mobileSlots.js`.
    - Render the artwork at 365 / 675 with `cqw` sizing, the cards from `cards.js`, the airplane-and-hearts SVG in the Breaking News photo, the fitted headline, the uncropped `Newspaper.jpeg` and the fitted editorial text.
    - _Requirements: 17.1, 17.2, 17.3, 17.4, 17.5, 17.6_
  - [x] 13.3 Build the mobile Menu page
    - Move `menuData` and the secret-code logic into `app/menu/menuData.js` and use it from both menus.
    - Render the fixed `MenuMobile.png` with a scrollable menu area measured to the frame's inner border.
    - _Requirements: 17.1, 17.7, 17.8_
  - [x] 13.4 Build the mobile Current Read page
    - Render `CurrentReadMobile.png`, the book link measured from the artwork, and the quotes on cream notes above the book, with overflow below it.
    - _Requirements: 17.1, 17.9, 17.10_
  - [x] 13.5 Build the mobile Journal page
    - Move the note logic into `app/journal/useStickyNotes.js` and use it from both journals.
    - Render `JournalBack.png` at screen height in a horizontal scroller like `mobileCafe.js`, with the notes at the desktop percentages and a fixed Note_Form bar on top.
    - _Requirements: 17.1, 17.11, 17.12, 17.13_
  - [x] 13.6 Write component tests for the mobile pages
    - Cover the home links, Daily Grind data and links, airplane SVG, uncropped editorial photo, menu scroll area and secret code, book link and quote split, journal fixed form, scroller and post flow.
    - Extend the slot property test (Property 21) to every rect in `mobileSlots.js` against 365 × 675.
    - _Requirements: 17.1, 17.2, 17.3, 17.4, 17.5, 17.7, 17.8, 17.9, 17.10, 17.11, 17.12, 17.13_

  - [ ] 13.7 Make the landing and café mobile pages scroll from the middle
    - Rewrite `app/mobileEntry.js` to show `PortfolioEntry.png` at screen height in a horizontal scroller, with the café and Daily Grind links at the desktop percentages.
    - Add `LISTED_LEFT_PERCENT = 35` and the initial scroll to both `app/mobileEntry.js` and `app/cafe/mobileCafe.js`, and add component tests.
    - _Requirements: 17.14, 17.15_

- [x] 14. Mobile checkpoint
  - Run `npm test` and `npx eslint app lib`, and confirm the desktop pages still pass. Ask the user to check each page in a phone-sized window.

## Notes

- The property tests map one-to-one to Properties 1 to 23 in the design.
- Task 1.3 must run before task 4.8, because the blog selectors depend on the live page.
- The Vercel response shape is unconfirmed. After the first `dryRun` call, adjust task 4.4's mapping if `targets.production` differs.
- Slot coordinates in `slots.js` are starting values. Check them against the artwork with `?sample=full`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.3", "2.1", "6.1", "10.1"] },
    { "id": 2, "tasks": ["2.2", "2.3", "2.4", "3.1", "10.2", "10.3", "11.1"] },
    { "id": 3, "tasks": ["3.2", "3.3", "3.4", "4.1", "4.4", "4.6", "4.8", "6.2", "10.4"] },
    { "id": 4, "tasks": ["4.2", "4.3", "4.5", "4.7", "4.9", "4.10", "6.3", "6.4", "6.5", "6.6", "7.1"] },
    { "id": 5, "tasks": ["5", "7.2", "7.3", "7.4", "7.5", "8.1", "8.2"] },
    { "id": 6, "tasks": ["8.3", "8.4", "8.5", "8.6", "10.5"] },
    { "id": 7, "tasks": ["9", "10.6", "11.2"] },
    { "id": 8, "tasks": ["12"] },
    { "id": 9, "tasks": ["13.1", "13.3", "13.4", "13.5"] },
    { "id": 10, "tasks": ["13.2"] },
    { "id": 11, "tasks": ["13.6", "13.7"] },
    { "id": 12, "tasks": ["14"] }
  ]
}
```
