# Blog fixtures

Captured from `https://spundhann.com/pages/blog` (a Shopify store). Task 4.8 (`sources/blog.js`) depends on this note.

## Fetching

The site sits behind a bot check. A request with a default or `curl`-style User-Agent returns HTTP 403 with a "Verifying your connection" page. A browser-like User-Agent (e.g. `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36`) returns the real page and feeds. `blog.js` must send such a header.

## Atom feeds

The blog page has **no** `<link rel="alternate" type="application/atom+xml">` tag, and `/pages/blog.atom`, `/blogs/news.atom` and `/blogs.atom` return 404. The page aggregates **three Shopify blogs**, each with its own feed at `/blogs/<handle>.atom`:

| Handle | Feed URL | Fixture |
| --- | --- | --- |
| `indian-decor` | https://spundhann.com/blogs/indian-decor.atom | `blog-feed-indian-decor.atom.xml` |
| `festivals` | https://spundhann.com/blogs/festivals.atom | `blog-feed-festivals.atom.xml` |
| `current-events` | https://spundhann.com/blogs/current-events.atom | `blog-feed-current-events.atom.xml` |

Handles come from the post links on the page (`/blogs/<handle>/<article-handle>`). To get the newest posts, `blog.js` should fetch all three feeds, merge, sort by `published` descending and keep five. Each fixture is trimmed to its first 5 entries; the content is real.

Entry markup (Atom, XML mode):

- title: `entry > title`
- link: `entry > link[rel="alternate"]` `href` (absolute)
- date: `entry > published` (ISO 8601 with offset, e.g. `2026-07-28T08:04:21-07:00`); `entry > updated` also exists
- excerpt: there is **no** `<summary>` and no `media:` element. Use `entry > content[type="html"]` (CDATA HTML); strip tags for `sourceText`
- image: not a separate element. Take the first `<img src>` inside the `content` HTML (absolute `https://cdn.shopify.com/...` URL), if any

## HTML page (fallback)

`blog-page.html` is the page trimmed to the first 5 of 8 post cards (scripts and style blocks removed). One card per post:

- card root: `div.featured-blog-posts-card` (also `[data-testid="featured-blog-posts-card"]`), with `data-card-link="/blogs/<handle>/<article>"`
- link: `a.featured-blog-posts-card__link` `href` (relative, prefix `https://spundhann.com`). The anchor text is visually hidden
- title: `h4` inside `.featured-blog-posts-card__content` (the same text is in `.visually-hidden` and the `img` `alt`)
- date: `.blog-post-details time[datetime]` `datetime` attribute (ISO UTC, e.g. `2026-07-28T15:04:21Z`)
- image: `.featured-blog-posts-card__image img` `src` (protocol-relative, e.g. `//spundhann.com/cdn/shop/articles/9.1.webp?v=...&width=3840`; prefix `https:`)
- excerpt: `rte-formatter.blog-post-card__content-text` text (already truncated by the site with a trailing `...`)
- category badge (not needed): `.fbp-badge`

The live page has 8 cards, which are not sorted by date across blogs, so sort by the `datetime` value before taking five.
