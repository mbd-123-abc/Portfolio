import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { parseAtom } from "../sources/blog.js";

// Feature: daily-grind-content-pipeline, Property 8: Blog entries survive an Atom round trip
// **Validates: Requirements 5.2, 5.3**

const BASE = "https://spundhann.com";
const pad = (n) => String(n).padStart(2, "0");

const escapeXml = (s) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

// Real feeds publish with a local offset, e.g. 2026-07-28T08:04:21-07:00.
function withOffset(ms, offsetMinutes) {
  const d = new Date(ms + offsetMinutes * 60000);
  const sign = offsetMinutes < 0 ? "-" : "+";
  const abs = Math.abs(offsetMinutes);
  return (
    `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}` +
    `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
  );
}

function serialize(entries) {
  const body = entries
    .map(
      (e) => `  <entry>
    <id>gid://shopify/OnlineStoreArticle/${e.index}</id>
    <published>${withOffset(e.ms, e.offset)}</published>
    <updated>${withOffset(e.ms, e.offset)}</updated>
    <link rel="alternate" type="text/html" href="${escapeXml(e.link)}"/>
    <title>${escapeXml(e.title)}</title>
    <content type="html"><![CDATA[${e.image ? `<img src="${e.image}" alt="x">` : ""}<p>Body ${e.index}</p>]]></content>
  </entry>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom">\n  <title>Blog</title>\n${body}\n</feed>`;
}

// Words that include XML-special characters, joined by single spaces so
// whitespace collapsing in the parser is a no-op.
const word = fc.string({
  unit: fc.constantFrom(..."abcXYZ019&<>\"'-:.,!?é"),
  minLength: 1,
  maxLength: 8,
});
const title = fc.array(word, { minLength: 1, maxLength: 5 }).map((w) => w.join(" "));

const entryArb = fc.record({
  title,
  absoluteLink: fc.boolean(),
  image: fc.constantFrom(undefined, "abs", "rel"),
  offset: fc.integer({ min: -12 * 60, max: 14 * 60 }),
});

const entriesArb = fc
  .tuple(
    fc.uniqueArray(fc.integer({ min: 0, max: 4000000000 }), { minLength: 0, maxLength: 12 }),
    fc.array(entryArb, { minLength: 12, maxLength: 12 }),
  )
  .map(([secs, props]) =>
    secs.map((s, i) => {
      const p = props[i];
      const path = `/blogs/news/post-${i}`;
      return {
        index: i,
        title: p.title,
        ms: s * 1000,
        offset: p.offset,
        link: p.absoluteLink ? `${BASE}${path}` : path,
        url: `${BASE}${path}`,
        image:
          p.image === "abs"
            ? `https://cdn.shopify.com/s/files/img-${i}.jpg?v=1`
            : p.image === "rel"
              ? `//cdn.shopify.com/s/files/img-${i}.jpg?v=1`
              : undefined,
        expectedImage:
          p.image === undefined ? undefined : `https://cdn.shopify.com/s/files/img-${i}.jpg?v=1`,
      };
    }),
  );

describe("parseAtom", () => {
  it("Property 8: Blog entries survive an Atom round trip", () => {
    fc.assert(
      fc.property(entriesArb, (entries) => {
        const out = parseAtom(serialize(entries), BASE);
        const expected = [...entries].sort((a, b) => b.ms - a.ms).slice(0, 5);

        expect(out).toHaveLength(expected.length);
        out.forEach((c, i) => {
          const e = expected[i];
          expect(c.title).toBe(e.title);
          expect(c.url).toBe(e.url);
          expect(c.date).toBe(new Date(e.ms).toISOString());
          expect(c.image).toBe(e.expectedImage);
        });
      }),
      { numRuns: 150 },
    );
  });
});
