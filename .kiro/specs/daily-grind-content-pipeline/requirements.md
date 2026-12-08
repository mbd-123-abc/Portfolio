# Requirements Document

## Introduction

The Daily Grind page is a newspaper-style spread drawn in `DailyGrind.png`. Its left page has a "Fresh off the Press" row with three polaroid cards, each with an image area and a READ button. Its right page has an "In the Works" row with three pinned notes, each with an image box and a baked-in label (brewing…, simmering…, steeping…).

This feature fills those six slots automatically. A once-a-day pipeline collects recent work from GitHub, Vercel, Google Drive and the Spundhann blog, labels each piece as finished or in-progress, and stores the newest three of each kind in Vercel KV. The Daily Grind page reads that stored result and draws it over the artwork.

Scope: the desktop page (`desktopDailyGrind.js`), the backend pipeline, and (Requirement 17) the mobile versions of the Daily Grind, Menu, Current Read and Journal pages.

Status rules:

- Fresh off the Press holds finished work: Vercel production deployments, Spundhann blog posts, and Google Docs in the Portfolio folder.
- In the Works holds unfinished or private work: GitHub repositories not deployed on Vercel, and Google Docs in the WIP folder.
- Private GitHub repositories appear only in In the Works, and only by repository name.

## Glossary

- **Pipeline**: The server-side process that fetches, normalizes, merges and stores portfolio items. It runs inside the Refresh_Route.
- **Refresh_Route**: The route handler at `app/api/refresh/route.js` that runs the Pipeline.
- **Read_Route**: The route handler at `app/api/portfolio/route.js` that returns the stored result to the browser.
- **Daily_Grind_Page**: The desktop page rendered by `app/dailygrind/desktopDailyGrind.js`.
- **Portfolio_Store**: The Vercel KV storage that holds the Pipeline result and the stored Drive preview images.
- **Portfolio_Item**: One normalized piece of work with the fields `id`, `title`, `type`, `status`, `date`, `source`, and optional `url`, `blurb`, `image` and `private`.
- **Finished_Item**: A Portfolio_Item whose `status` is `finished`. It is shown in Fresh off the Press.
- **WIP_Item**: A Portfolio_Item whose `status` is `wip`. It is shown in In the Works.
- **Source**: One of GitHub, Vercel, Google_Drive or Spundhann_Blog.
- **GitHub_Source**: The GitHub REST API, read with a server-side personal access token.
- **Vercel_Source**: The Vercel REST API, read with a server-side token.
- **Google_Drive**: The Google Drive API, read through a service account.
- **WIP_Folder**: The Google Drive folder identified by `GOOGLE_DRIVE_WIP_FOLDER_ID`.
- **Portfolio_Folder**: The Google Drive folder identified by `GOOGLE_DRIVE_PORTFOLIO_FOLDER_ID`.
- **Spundhann_Blog**: The blog at `https://spundhann.com/pages/blog` and its Atom feed, if one exists.
- **Private_Repository**: A GitHub repository whose `private` flag is true.
- **Private_Item**: A Portfolio_Item with `private` set to true: a Private_Repository item or a WIP Google Doc.
- **Preview_Image**: The image shown in a card's image area: a GitHub social preview, a Drive thumbnail, or a Vercel site image.
- **Development_Mode**: The state in which the environment variable `NODE_ENV` equals `development`, as set by `next dev`.
- **Sample_Snapshot**: A built-in set of fake Portfolio_Items, bundled with the code, that has the same shape as a real Portfolio_Store snapshot. It is never written to the Portfolio_Store.
- **Dry_Run**: A Refresh_Route call that runs the Pipeline but writes nothing to the Portfolio_Store.
- **Cron_Secret**: The value of the `CRON_SECRET` environment variable.
- **Mobile_Page**: A page component rendered by `app/<page>/page.js` when the window is narrower than 768 pixels: `mobileDailyGrind.js`, `mobileMenu.js`, `mobileCurrentread.js` or `mobileJournal.js`.
- **Mobile_Artwork**: The 365 × 675 background image of a Mobile_Page: `DailyGrindMobile.png`, `MenuMobile.png` or `CurrentReadMobile.png`. The Journal Mobile_Page uses the 1536 × 1024 `JournalBack.png`.
- **Note_Form**: The Journal's "Leave a Note" text input and its Post button.
- **Fresh_Row**: The three polaroid slots under "Fresh off the Press" in the artwork.
- **Works_Row**: The three pinned-note slots under "In the Works" in the artwork.

## Requirements

### Requirement 1: Authenticated daily refresh

**User Story:** As the site owner, I want the pipeline to run on its own every day at 12 AM Pacific Standard Time and to be callable only by the scheduler or by me, so that the content stays fresh without anyone else triggering it.ntent stays fresh without anyone else triggering it.

#### Acceptance Criteria

1. THE Refresh_Route SHALL accept GET requests.
2. WHEN a request to the Refresh_Route has an `Authorization` header equal to `Bearer ` followed by the Cron_Secret, THE Refresh_Route SHALL run the Pipeline.
3. IF a request to the Refresh_Route has a missing or non-matching `Authorization` header, THEN THE Refresh_Route SHALL respond with status 401 and SHALL NOT call any Source.
4. IF the Cron_Secret is not configured, THEN THE Refresh_Route SHALL respond with status 500 and SHALL NOT call any Source.
5. THE Pipeline SHALL be scheduled by a Vercel cron entry in `vercel.json` that calls the Refresh_Route once per day at 08:00 UTC, which is 12 AM Pacific Standard Time and 1 AM Pacific Daylight Time.
6. WHEN the Vercel cron entry fires, THE Refresh_Route SHALL run the Pipeline without any manual step from the site owner.
7. THE Daily_Grind_Page and the Read_Route SHALL NOT call the Refresh_Route, so that a visitor can never trigger a refresh.
8. WHEN the Pipeline finishes, THE Refresh_Route SHALL respond with status 200 and a JSON body that lists each Source with a result of `ok` or `failed`.

### Requirement 2: GitHub work

**User Story:** As the site owner, I want my most recently pushed GitHub repositories shown as work in progress, so that In the Works reflects what I am coding.

#### Acceptance Criteria

1. WHEN the Pipeline runs, THE Pipeline SHALL request the authenticated user's repositories from the GitHub_Source sorted by last push, newest first.
2. THE Pipeline SHALL create one WIP_Item of type `code` for each of the five most recently pushed repositories that are not archived, are not forks, and are not excluded by requirement 2.7.
3. WHEN a repository is public, THE Pipeline SHALL set the item `title` to the repository name, `url` to the repository URL, `blurb` to the first line of the latest commit message, and `date` to the latest commit author date.
4. WHEN a repository is a Private_Repository, THE Pipeline SHALL set the item `title` to the repository name and `date` to the repository's last push time.
5. WHEN a repository is a Private_Repository, THE Pipeline SHALL NOT request its commits or its description, and SHALL NOT set `url`, `blurb` or `image` on its item.
6. THE Pipeline SHALL NOT assign the status `finished` to any item created from a Private_Repository.
7. WHERE a GitHub repository has the topic `hide`, THE Pipeline SHALL omit that repository.

### Requirement 3: Vercel deployments

**User Story:** As the site owner, I want projects that are live on Vercel treated as finished, so that Fresh off the Press shows what I have shipped.

#### Acceptance Criteria

1. WHEN the Pipeline runs, THE Pipeline SHALL request the owner's projects from the Vercel_Source.
2. THE Pipeline SHALL create one Finished_Item of type `code` for each project that has a production deployment in the `READY` state.
3. THE Pipeline SHALL set the item `date` to the creation time of the project's latest production deployment.
4. THE Pipeline SHALL set the item `title` to the project name and `url` to the project's production domain, using the `https` scheme.
5. WHEN a Vercel project and a GitHub repository have the same name, THE Pipeline SHALL emit only the Vercel Finished_Item and SHALL omit the GitHub WIP_Item.
6. IF a Vercel project is linked to a Private_Repository, THEN THE Pipeline SHALL NOT create a Finished_Item for it, and SHALL create a WIP_Item that has only the repository name, per requirement 2.4.

### Requirement 4: Google Drive writing

**User Story:** As the site owner, I want to move a Google Doc between two folders to mark it as in progress or finished, so that I never have to edit a list by hand.

#### Acceptance Criteria

1. WHEN the Pipeline runs, THE Pipeline SHALL list the files in the WIP_Folder and in the Portfolio_Folder using the Google_Drive service account, ordered by `modifiedTime` descending, up to five files per folder.
2. THE Pipeline SHALL create one WIP_Item of type `writing` for each file in the WIP_Folder.
3. THE Pipeline SHALL create one Finished_Item of type `writing` for each file in the Portfolio_Folder.
4. THE Pipeline SHALL set each writing item's `title` to the file name and `date` to the file's `modifiedTime`. THE Pipeline SHALL set `url` to the file's `webViewLink` on Finished_Items only, and SHALL NOT set `url` on WIP_Items, because WIP documents are private. THE Pipeline SHALL set `private` to true on WIP Drive items.
5. IF the same file appears in both folders, THEN THE Pipeline SHALL treat it as a Finished_Item only.
6. THE Pipeline SHALL NOT read the contents of any Google Doc.
7. THE Pipeline SHALL NOT set a `blurb` on any item of type `writing`.

### Requirement 5: Spundhann blog

**User Story:** As the site owner, I want my latest blog posts shown as finished work, so that Fresh off the Press includes my published writing.

#### Acceptance Criteria

1. WHEN the Pipeline runs, THE Pipeline SHALL read the Spundhann_Blog, preferring its Atom feed and using the blog page HTML only if no feed is available.
2. THE Pipeline SHALL create one Finished_Item of type `blog` for each of the five newest posts.
3. THE Pipeline SHALL set each blog item's `title` to the post title, `url` to the absolute post URL, `date` to the post publish date, and `image` to the post image URL when one is present.
4. IF the blog page cannot be parsed into at least one post, THEN THE Pipeline SHALL mark the Spundhann_Blog result as `failed`.

### Requirement 6: Merge, rank and slice

**User Story:** As the site owner, I want one timeline across all sources, so that the newest work from any source takes the top slots.

#### Acceptance Criteria

1. THE Pipeline SHALL convert every Source timestamp to an ISO 8601 UTC string in the `date` field.
2. THE Pipeline SHALL merge the items from all Sources into one list before ranking.
3. THE Pipeline SHALL remove items with a duplicate `id`, where `id` is built from the Source name and the Source's own identifier.
4. THE Pipeline SHALL sort Finished_Items by `date` descending and keep the first three.
5. THE Pipeline SHALL sort WIP_Items by `date` descending and keep the first three.
6. WHEN two items have the same `date`, THE Pipeline SHALL order them by `id` ascending so that the output is deterministic.
7. IF a Source returns fewer items than the slots available, THEN THE Pipeline SHALL fill the slots from the remaining Sources and leave any unfilled slot empty.

### Requirement 7: Blurbs

**User Story:** As the site owner, I want a short plain-text line on public cards, so that cards read well without me writing each one and without any generated text.

#### Acceptance Criteria

1. WHEN a public GitHub item is built, THE Pipeline SHALL set its `blurb` to the first line of the latest commit message.
2. WHEN a blog item is built, THE Pipeline SHALL set its `blurb` to the post excerpt.
3. THE Pipeline SHALL NOT set a `blurb` on Vercel items, on Drive items, or on Private_Items.
4. THE Pipeline SHALL make every `blurb` plain text with no markdown or control characters, no em dashes (U+2014) and no en dashes (U+2013), a single sentence, and at most 120 characters.
5. WHEN a source text has no usable excerpt, THE Pipeline SHALL omit `blurb`.
6. THE Pipeline SHALL NOT send any item text to a language model or any other generation service.

### Requirement 8: Storage and failure tolerance

**User Story:** As the site owner, I want one failing service not to wipe the page, so that visitors always see the last good content.

#### Acceptance Criteria

1. WHEN the Pipeline finishes, THE Pipeline SHALL write an object with the fields `fresh`, `works` and `updatedAt` to the Portfolio_Store under the key `portfolio_pipeline`.
2. THE Pipeline SHALL fetch each Source independently so that one Source failing does not stop the others.
3. IF a Source fails, THEN THE Pipeline SHALL extract the items whose `source` matches that Source from the previous Portfolio_Store snapshot, merge them with the new items from the Sources that succeeded, rank and slice the merged list per requirement 6, and mark the failed Source as `failed` in the Refresh_Route response.
4. IF every Source fails, THEN THE Pipeline SHALL leave the Portfolio_Store unchanged and THE Refresh_Route SHALL respond with status 502.
5. IF writing to the Portfolio_Store fails, THEN THE Refresh_Route SHALL respond with status 500 and the previous snapshot SHALL remain readable.
6. THE Pipeline SHALL log failures on the server without including tokens or private repository details other than the repository name.

### Requirement 9: Read endpoint

**User Story:** As a visitor, I want the page to load its content quickly, so that I never wait on GitHub, Vercel, Google or Shopify.

#### Acceptance Criteria

1. THE Read_Route SHALL accept GET requests and SHALL NOT require authentication.
2. WHEN the Portfolio_Store holds a snapshot, THE Read_Route SHALL respond with status 200 and a JSON body containing `fresh`, `works` and `updatedAt`.
3. WHEN the Portfolio_Store holds no snapshot, THE Read_Route SHALL respond with status 200 and a body with empty `fresh` and `works` arrays.
4. IF reading the Portfolio_Store fails, THEN THE Read_Route SHALL respond with status 500 and a generic error message that includes no internal details.
5. THE Read_Route SHALL NOT call any Source.
6. THE Read_Route SHALL NOT return a field that is not part of the Portfolio_Item definition.

### Requirement 10: Fresh off the Press row

**User Story:** As a visitor, I want to see the three newest finished pieces on the left page, so that I can open them.

#### Acceptance Criteria

1. WHEN the Daily_Grind_Page loads, THE Daily_Grind_Page SHALL request the Read_Route once.
2. THE Daily_Grind_Page SHALL place the Fresh_Row cards over the artwork from newest on the left to oldest on the right.
3. THE Daily_Grind_Page SHALL show each Finished_Item's `title` and `blurb` as plain text.
4. WHEN a Finished_Item has an `image`, THE Daily_Grind_Page SHALL show it in the card's image area.
5. WHEN a Finished_Item has no `image`, THE Daily_Grind_Page SHALL leave the card's image area as drawn in the artwork.
6. WHEN a visitor activates the READ button of a card whose item has a `url`, THE Daily_Grind_Page SHALL open that `url` in a new tab with `rel="noopener noreferrer"`.
7. IF a Finished_Item `url` does not start with `https://` or `http://`, THEN THE Daily_Grind_Page SHALL render the card without a link.

### Requirement 11: In the Works row

**User Story:** As a visitor, I want to see the three newest unfinished pieces on the right page, so that I know what is being made.

#### Acceptance Criteria

1. THE Daily_Grind_Page SHALL place the Works_Row notes over the artwork from newest on the left (brewing…) to oldest on the right (steeping…).
2. THE Daily_Grind_Page SHALL show each WIP_Item's `title` as plain text.
3. WHEN a WIP_Item has a `blurb`, THE Daily_Grind_Page SHALL show it as plain text under the title.
4. WHEN a WIP_Item has a `url`, THE Daily_Grind_Page SHALL make the note a link that opens in a new tab with `rel="noopener noreferrer"`.
5. WHEN a WIP_Item has no `url`, THE Daily_Grind_Page SHALL render the note without a link.
6. THE Daily_Grind_Page SHALL NOT draw its own brewing, simmering or steeping labels, because they are part of the artwork.

### Requirement 12: Layout over the artwork

**User Story:** As a visitor, I want the text to sit inside the drawn slots at any desktop window size, so that the page looks like the illustration.

#### Acceptance Criteria

1. THE Daily_Grind_Page SHALL keep the artwork at its 3:2 aspect ratio and fit it inside the viewport without cropping.
2. THE Daily_Grind_Page SHALL position every overlay using percentages of the artwork box, so that overlays stay aligned with their slots when the viewport is resized.
3. THE Daily_Grind_Page SHALL clip overflowing card text inside its slot and SHALL NOT draw text outside the slot.
4. THE Daily_Grind_Page SHALL scale overlay text size with the artwork width.

### Requirement 13: Loading, empty and failure states

**User Story:** As a visitor, I want the page to stay usable when data is missing, so that a bad refresh never leaves a broken page.

#### Acceptance Criteria

1. WHILE the Read_Route request is pending, THE Daily_Grind_Page SHALL show the artwork with empty slots.
2. IF the Read_Route request fails, THEN THE Daily_Grind_Page SHALL show the artwork with empty slots and SHALL NOT throw an unhandled error.
3. WHEN `fresh` or `works` has fewer than three items, THE Daily_Grind_Page SHALL render only the slots that have items and leave the others as drawn.
4. IF the response body is not in the expected shape, THEN THE Daily_Grind_Page SHALL treat both rows as empty.

### Requirement 14: Secrets and privacy

**User Story:** As the site owner, I want credentials and private details kept server-side, so that nothing sensitive reaches the browser.

#### Acceptance Criteria

1. THE Pipeline SHALL read the GitHub token, Vercel token, Google service account credentials, and Cron_Secret only from server-side environment variables that have no `NEXT_PUBLIC_` prefix.
2. THE Read_Route SHALL NOT return any token, credential, Google file ID, or Private_Repository field other than the repository name.
3. THE Pipeline SHALL NOT write any Private_Repository field other than the repository name and last push time to the Portfolio_Store.
4. THE repository `.gitignore` SHALL continue to exclude `.env`.
5. THE Pipeline SHALL grant the GitHub token and the Google service account read-only access.

### Requirement 15: Development test triggers

**User Story:** As the site owner, I want to test the page and the pipeline locally before the first nightly run, so that I can check the layout and the sources without waiting for the cron or touching the live data.

#### Acceptance Criteria

1. WHILE the system is in Development_Mode, WHEN a Read_Route request has the query `sample=full`, THE Read_Route SHALL respond with a Sample_Snapshot that has three Finished_Items and three WIP_Items.
2. WHILE the system is in Development_Mode, WHEN a Read_Route request has the query `sample=partial`, THE Read_Route SHALL respond with a Sample_Snapshot that has one Finished_Item and two WIP_Items.
3. WHILE the system is in Development_Mode, WHEN a Read_Route request has the query `sample=empty`, THE Read_Route SHALL respond with empty `fresh` and `works` arrays.
4. THE Sample_Snapshot with `sample=full` SHALL include a Finished_Item without an `image`, an item with a 120-character blurb, an item with a very long title, a WIP_Item without a `url`, and a WIP_Item that has only a `title` and `date`.
5. IF the system is not in Development_Mode, THEN THE Read_Route SHALL ignore the `sample` query and respond with the stored snapshot.
6. WHILE the system is in Development_Mode, WHEN the Daily_Grind_Page URL has a `sample` query, THE Daily_Grind_Page SHALL pass the same `sample` value to the Read_Route.
7. IF the system is not in Development_Mode, THEN THE Daily_Grind_Page SHALL NOT pass any `sample` value to the Read_Route.
8. THE Read_Route SHALL NOT write a Sample_Snapshot to the Portfolio_Store.
9. WHEN an authenticated Refresh_Route request has the query `dryRun=1`, THE Refresh_Route SHALL run the Pipeline as a Dry_Run and respond with the resulting `fresh` and `works` arrays and the result of each Source.
10. WHILE a Refresh_Route request is a Dry_Run, THE Pipeline SHALL NOT write to the Portfolio_Store and SHALL NOT fetch any Preview_Image.
11. IF a Refresh_Route request has `dryRun=1` and lacks a valid `Authorization` header, THEN THE Refresh_Route SHALL respond as defined in requirement 1.3.

### Requirement 16: Card previews and the private marker

**User Story:** As a visitor, I want a picture on each public card and a clear symbol on private ones, so that the page looks finished and I can tell which work is private.

#### Acceptance Criteria

1. WHEN a GitHub repository is public, THE Pipeline SHALL set the item `image` to `https://opengraph.githubassets.com/1/<full_name>`.
2. WHEN a GitHub repository is a Private_Repository, THE Pipeline SHALL set `private` to true on its item and SHALL NOT set `image`.
3. THE Pipeline SHALL set `private` to true on every WIP Drive item and SHALL NOT set `url` or `image` on it.
4. WHEN a finished Drive item is among the final six and the run is not a Dry_Run, THE Pipeline SHALL download the file's thumbnail, store it in the Portfolio_Store under the key `portfolio_preview:<file id>`, and set the item `image` to `/api/preview/<file id>`.
5. WHEN a Vercel item is among the final six, the run is not a Dry_Run, and its linked repository is neither private nor unknown, THE Pipeline SHALL set `image` to the page's `og:image` or `twitter:image` and, when neither exists, to `https://image.thum.io/get/width/600/<url>`.
6. IF a preview cannot be fetched, THEN THE Pipeline SHALL leave the item without an `image` and SHALL NOT fail the run.
7. WHEN a request to `app/api/preview/[id]/route.js` has a well-formed id and `drive:<id>` is a finished Drive item in the current snapshot's `fresh` list, THE route SHALL serve the stored image. IF the id is malformed, not in that list, or has no stored image, THEN THE route SHALL respond with status 404.
8. IF the `private` value of an item is not the boolean true, THEN THE Read_Route and the page parser SHALL drop it.
9. IF an item `image` is neither an `https://` URL nor a `/api/preview/<id>` path, THEN THE Daily_Grind_Page and its parser SHALL drop it.
10. WHEN an item has an `image`, THE Daily_Grind_Page SHALL show it in the card's image area, covering the area, with an empty `alt`, no referrer, lazy loading and no pointer events, and SHALL hide it when it fails to load.
11. WHEN an item has `private` set to true, THE Daily_Grind_Page SHALL show an incognito icon (hat and glasses) with `role="img"` and `aria-label="Private"` centered in the card's image area, in the text color at about 55% opacity and about 45% of the area's smaller side.
12. WHEN an item is not private and has no `image`, THE Daily_Grind_Page SHALL show nothing in the image area.
13. WHEN an item has no `blurb`, THE Daily_Grind_Page SHALL let the title use up to four lines of the text area, and up to three lines when there is a `blurb`.
14. WHEN a title is longer than 28 characters, THE Daily_Grind_Page SHALL scale its font to about 85%, and to about 75% when longer than 45 characters, in `cqw` units, with normal word wrapping.

### Requirement 17: Mobile pages

**User Story:** As a visitor on a phone, I want the Daily Grind, Menu, Current Read and Journal pages to show the same content as on desktop over their mobile artwork, so that the site works on small screens.

#### Acceptance Criteria

1. THE Mobile_Page for each of the four pages SHALL show a home button that links to `/cafe`, matching the desktop pages.
2. THE Daily_Grind Mobile_Page SHALL show `DailyGrindMobile.png` at its 365 × 675 aspect ratio, scaled to the window width, and SHALL position every overlay by percentages of the Mobile_Artwork measured from its pixels.
3. THE Daily_Grind Mobile_Page SHALL request the Read_Route once and show the same `fresh` and `works` items, links, previews, incognito icons, title scaling and plain-text rules as the desktop Daily_Grind_Page, and SHALL NOT show the card blurbs.
4. THE Daily_Grind Mobile_Page SHALL show a drawn airplane surrounded by hearts in the Breaking News photo, and the Breaking News headline on the lines next to it.
5. THE Daily_Grind Mobile_Page SHALL show `Newspaper.jpeg` uncropped inside the Author's Editorial photo and the editorial text on the lines next to it, in solid text color.
6. THE Daily_Grind Mobile_Page SHALL shrink the Breaking News headline and the editorial text to fit their areas and SHALL NOT truncate either of them.
7. THE Menu Mobile_Page SHALL keep `MenuMobile.png` fixed and SHALL show the four menu sections, the Archive links and the secret-code input in a scrollable area inside the frame's inner border.
8. WHEN a visitor enters the secret code `3spr3ss0` and presses Enter on the Menu Mobile_Page, THE Menu Mobile_Page SHALL behave as the desktop menu does.
9. THE Current_Read Mobile_Page SHALL show `CurrentReadMobile.png` and SHALL make the book a link to `NEXT_PUBLIC_CURRENT_READ`.
10. THE Current_Read Mobile_Page SHALL show `NEXT_PUBLIC_CURRENT_READ_QUOTE` as plain text with its line breaks preserved.
11. THE Journal Mobile_Page SHALL show `JournalBack.png` at the screen height with horizontal scrolling, as `mobileCafe.js` does, and SHALL place the listed and pinned sticky notes over it at the same relative positions as the desktop Journal.
12. WHILE the Journal Mobile_Page is scrolled in any direction, THE Note_Form SHALL stay fixed at the top of the screen.
13. THE Journal Mobile_Page SHALL keep the existing sticky-note loading, posting, rate-limit and error behavior.
14. THE landing Mobile_Page (`app/mobileEntry.js`) SHALL show the desktop `PortfolioEntry.png` at the screen height with horizontal scrolling, and SHALL place the café and Daily Grind links over it at the same relative positions as `app/desktopEntry.js`.
15. WHEN the landing or café Mobile_Page first renders, THE page SHALL scroll horizontally to `LISTED_LEFT_PERCENT` (set in each file) percent of the image width, so the middle of the scene is in view.
16. THE café Mobile_Page SHALL place the same links and secret-code button over `Cafe.png` at the same relative positions as `app/cafe/desktopCafe.js`.
17. THE landing, café and Current_Read pages SHALL show a golden glow around each tap area drawn over the artwork, on desktop and mobile, except the café secret-code button, until the visitor activates that tap area once on the device, after which THE page SHALL stop showing that glow on later visits.

### Requirement 18: Scroll hints
**User Story:** As a visitor on a phone, I want a visible arrow where a page continues past the screen edge, so that I know I can scroll.
#### Acceptance Criteria
1. WHILE a scrolling Mobile_Page has more content past an edge, THE page SHALL show an arrow chevron at that edge pointing toward the unseen content: left and right for horizontal scrolling, up and down for vertical scrolling.
2. WHEN the visitor scrolls to within 4 pixels of an edge, THE page SHALL hide the arrow for that edge, and SHALL fade arrows in and out instead of switching them instantly.
3. THE scroll hints SHALL NOT receive taps or other pointer events, so that links and buttons under them stay usable.
4. THE scroll hints SHALL be hidden from screen readers with `aria-hidden="true"`.
5. WHILE the visitor prefers reduced motion, THE scroll hints SHALL NOT animate.
6. THE landing, café and Journal Mobile_Pages SHALL show horizontal scroll hints, and THE Daily_Grind, Menu and Current_Read Mobile_Pages SHALL show vertical scroll hints, with the Menu hint kept inside the menu frame.
7. WHEN the visitor scrolls to an edge by their own interaction, THE page SHALL remember that side on the device and SHALL NOT show the arrow for that side again, on that visit or on later visits.
8. THE initial scroll position, and any scroll the page performs programmatically before the visitor interacts, SHALL NOT count as reaching an edge.
9. IF browser storage is unavailable, THEN THE page SHALL hide the arrow for the reached side for the current visit only and SHALL NOT fail.
10. THE Menu and Daily_Grind Mobile_Pages SHALL show only the down arrow and SHALL NOT show an up arrow.
