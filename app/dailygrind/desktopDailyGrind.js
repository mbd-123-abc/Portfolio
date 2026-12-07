/*Mahika Bagri*/
/*August 10 2026*/

"use client";

import { useEffect, useState } from "react";
import { ART_WIDTH as ART_WIDTH_PX, SLOTS, toPercent } from "../../lib/portfolio/slots";
import { parsePortfolioResponse } from "../../lib/portfolio/parse";
import { safeImageSrc, safeUrl } from "../../lib/portfolio/sanitize";
import { useFitText } from "../../lib/portfolio/fitText";

// Spacing of the ruled lines in DailyGrind.png (25.125px of 1536), in cqw.
const EDITORIAL_LINE_CQW = (25.125 / 1536) * 100;
const TEXT_COLOR = "#5a4636";
// The headline is never truncated: its font size auto-shrinks to fit the slot.
export const BREAKING_NEWS = "Local developer refuses to rest after 24-hour flight; caught instead animating portfolio, writing job applications, catching up on GitHub backlogs, and writing a new book.";
// Auto-fits to the ruled lines beside the polaroid: line height equals the rule spacing.
export const EDITORIAL_TEXT = "Sometimes I scare myself out of doing things. Finishing a project, going to an event, even talking to someone. If there is anything my cousin's wedding taught me, it is you cannot stop bad things from happening (trust me... they will happen), you can only choose not to focus on them. So when I got back, instead of fretting about being unable to sleep, I used the time to finish all the projects I was anxious about. Exhausted? Yes. But the backlog is finally clear.";

function boxStyle(rect) {
  const p = toPercent(rect);
  return {
    position: "absolute",
    left: `${p.left}%`,
    top: `${p.top}%`,
    width: `${p.width}%`,
    height: `${p.height}%`,
  };
}

function linkStyle(rect) {
  return {
    ...boxStyle(rect),
    display: "block",
    background: "transparent",
    zIndex: 3,
    cursor: "pointer",
    pointerEvents: "auto",
  };
}

const IMAGE_INSET = 0.05;
const MARK_INSET = 0.08;

/** Shrink a rect by `frac` of its width/height on every side. */
export function insetRect(rect, frac = IMAGE_INSET) {
  const dx = rect.w * frac;
  const dy = rect.h * frac;
  return { x: rect.x + dx, y: rect.y + dy, w: rect.w - 2 * dx, h: rect.h - 2 * dy };
}

const TITLE_FONT_FAMILY = "var(--font-permanentMarker), cursive";

const TITLE_FONT_CQW = 1.1;
const BLURB_FONT_CQW = 0.9;
const LINE_HEIGHT = 1.15;
const BLURB_GAP_CQW = 0.2;
const CHAR_WIDTH_BOLD = 0.62;
const ART_WIDTH_CQW = 100;

/** Title font size in cqw: smaller for long titles so they fit the slot. */
export function titleFontSize(title) {
  const n = typeof title === "string" ? title.length : 0;
  if (n > 45) return TITLE_FONT_CQW * 0.75;
  if (n > 28) return TITLE_FONT_CQW * 0.85;
  return TITLE_FONT_CQW;
}

/** Title lines allowed: the whole rect without a blurb, otherwise up to 3. */
export function titleLineLimit(hasBlurb) {
  return hasBlurb ? 3 : 4;
}

/** Rough wrapped line count for text of the given font size in a box of widthCqw. */
function estimateLines(text, fontCqw, charWidth, widthCqw) {
  const perLine = Math.max(1, Math.floor(widthCqw / (fontCqw * charWidth)));
  let lines = 1;
  let used = 0;
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    const len = word.length;
    if (len > perLine) {
      const chunks = Math.ceil(len / perLine);
      lines += (used ? 1 : 0) + chunks - 1;
      used = len - (chunks - 1) * perLine;
    } else if (used === 0) {
      used = len;
    } else if (used + 1 + len <= perLine) {
      used += 1 + len;
    } else {
      lines += 1;
      used = len;
    }
  }
  return lines;
}

function clamp(lines, wrap = "normal") {
  return {
    display: "-webkit-box",
    WebkitBoxOrient: "vertical",
    WebkitLineClamp: lines,
    overflow: "hidden",
    overflowWrap: wrap,
  };
}

function CardText({ rect, title, blurb, maxBlurbLines }) {
  const hasBlurb = typeof blurb === "string" && blurb.trim() !== "";
  const titleLines = titleLineLimit(hasBlurb);
  const fontSize = titleFontSize(title);
  const widthCqw = (rect.w / ART_WIDTH_PX) * ART_WIDTH_CQW;
  const heightCqw = (rect.h / ART_WIDTH_PX) * ART_WIDTH_CQW;
  // Break inside words only when one word is longer than a line.
  const longWord = String(title)
    .split(/\s+/)
    .some((w) => w.length * fontSize * CHAR_WIDTH_BOLD > widthCqw);
  const usedTitleLines = Math.min(
    titleLines,
    estimateLines(title, fontSize, CHAR_WIDTH_BOLD, widthCqw),
  );
  // The blurb gets the lines left under the title.
  const leftCqw = heightCqw - usedTitleLines * fontSize * LINE_HEIGHT - BLURB_GAP_CQW;
  const blurbLines = Math.max(
    1,
    Math.min(maxBlurbLines, Math.floor(leftCqw / (BLURB_FONT_CQW * LINE_HEIGHT))),
  );
  return (
    <div
      style={{
        ...boxStyle(rect),
        overflow: "hidden",
        color: TEXT_COLOR,
        fontFamily: "inherit",
        lineHeight: LINE_HEIGHT,
        textAlign: "center",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          ...clamp(titleLines, longWord ? "anywhere" : "normal"),
          fontFamily: TITLE_FONT_FAMILY,
          fontSize: `${fontSize}cqw`,
          fontWeight: 700,
        }}
      >
        {title}
      </div>
      {hasBlurb ? (
        <div
          style={{
            ...clamp(blurbLines, "normal"),
            fontSize: `${BLURB_FONT_CQW}cqw`,
            marginTop: `${BLURB_GAP_CQW}cqw`,
          }}
        >
          {blurb}
        </div>
      ) : null}
    </div>
  );
}

function CardImage({ src, rect }) {
  const safe = safeImageSrc(src);
  const [failed, setFailed] = useState(false);
  if (!safe || failed) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={safe}
      alt=""
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      style={{
        ...boxStyle(insetRect(rect)),
        boxSizing: "border-box",
        objectFit: "cover",
        objectPosition: "top",
        // Multiply turns the white page into the paper/tint beneath. No background
        // here, and the parent container is not `isolation: isolate`, so the
        // artwork <img> sibling is part of the backdrop being blended.
        mixBlendMode: "multiply",
        opacity: 1,
        filter: "contrast(1.2) sepia(0.1)",
        border: "1px solid rgba(90,70,54,0.25)",
        pointerEvents: "none",
        zIndex: 1,
      }}
    />
  );
}

/** Incognito symbol (hat and glasses) centered in a card's image rect. */
function PrivateMark({ rect }) {
  const inner = insetRect(rect, MARK_INSET);
  const size = Math.min(inner.w, inner.h) * 0.5;
  const cx = inner.x + inner.w / 2;
  const cy = inner.y + inner.h / 2;
  return (
    <svg
      role="img"
      aria-label="Private"
      viewBox="0 0 24 24"
      fill="none"
      stroke={TEXT_COLOR}
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{
        ...boxStyle({ x: cx - size / 2, y: cy - size / 2, w: size, h: size }),
        opacity: 0.55,
        pointerEvents: "none",
        zIndex: 1,
      }}
    >
      <path d="M3 11h18" />
      <path d="M6 11l1.5-6h9L18 11" />
      <circle cx="7.5" cy="16.5" r="2.5" />
      <circle cx="16.5" cy="16.5" r="2.5" />
      <path d="M10 16h4" />
    </svg>
  );
}

function CardVisual({ item, rect }) {
  if (item.private === true && !safeImageSrc(item.image)) return <PrivateMark rect={rect} />;
  return <CardImage src={item.image} rect={rect} />;
}

function FreshCard({ item, slot }) {
  if (!item || typeof item.title !== "string") return null;
  const url = safeUrl(item.url);
  return (
    <>
      <CardVisual item={item} rect={slot.image} />
      <CardText rect={slot.text} title={item.title} blurb={item.blurb} maxBlurbLines={2} />
      {url ? (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Read ${item.title}`}
          style={linkStyle(slot.read)}
        />
      ) : null}
    </>
  );
}
function WorksNote({ item, slot }) {
  if (!item || typeof item.title !== "string") return null;
  const url = safeUrl(item.url);
  return (
    <>
      <CardVisual item={item} rect={slot.image} />
      <CardText rect={slot.text} title={item.title} blurb={item.blurb} maxBlurbLines={3} />
      {url ? (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${item.title}`}
          style={linkStyle(slot.label)}
        />
      ) : null}
    </>
  );
}

export default function DesktopDailyGrind() {
  const [data, setData] = useState({ fresh: [], works: [] });
  const [fitBoxRef, fitTextRef, fitSize] = useFitText(BREAKING_NEWS, { max: 4, min: 0.9, step: 0.05 });
  const [edBoxRef, edTextRef, edSize, edLine] = useFitText(EDITORIAL_TEXT, {
    max: 1.1,
    min: 0.6,
    step: 0.02,
    lineHeight: EDITORIAL_LINE_CQW,
  });

  useEffect(() => {
    const controller = new AbortController();
    let query = "";
    try {
      if (process.env.NODE_ENV === "development") {
        const sample = new URLSearchParams(window.location.search).get("sample");
        if (sample !== null) query = `?sample=${encodeURIComponent(sample)}`;
      }
    } catch {
      query = "";
    }

    (async () => {
      try {
        const res = await fetch(`/api/portfolio${query}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const json = await res.json();
        if (controller.signal.aborted) return;
        setData(parsePortfolioResponse(json));
      } catch {
        // Keep the empty state on any failure or abort.
      }
    })();

    return () => controller.abort();
  }, []);

  return (
    <div
      style={{
        width: "100vw",
        height: "100vh",
        display: "grid",
        placeItems: "center",
      }}
    >
      <div
        style={{
          position: "relative",
          width: "min(100vw, 150vh)",
          aspectRatio: "3 / 2",
          containerType: "inline-size",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/DailyGrind.png"
          alt="The Daily Grind"
          style={{ width: "100%", height: "100%" }}
        />
        <div
          ref={fitBoxRef}
          style={{
            ...boxStyle(SLOTS.breakingNews),
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "visible",
            pointerEvents: "none",
          }}
        >
          <div
            ref={fitTextRef}
            style={{
              width: "100%",
              flex: "none",
              overflowWrap: "normal",
              fontFamily: TITLE_FONT_FAMILY,
              fontSize: `${fitSize}cqw`,
              lineHeight: LINE_HEIGHT,
              color: TEXT_COLOR,
              textAlign: "center",
            }}
          >
            {BREAKING_NEWS}
          </div>
        </div>
        <div
          ref={edBoxRef}
          style={{
            ...boxStyle(SLOTS.editorial),
            overflow: "visible",
            pointerEvents: "none",
          }}
        >
          <div
            ref={edTextRef}
            style={{
              width: "100%",
              fontFamily: TITLE_FONT_FAMILY,
              fontStyle: "italic",
              fontSize: `${edSize}cqw`,
              lineHeight: `${edLine}cqw`,
              overflowWrap: "normal",
              color: TEXT_COLOR,
              textAlign: "left",
            }}
          >
            {EDITORIAL_TEXT}
          </div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/Newspaper.jpeg"
          alt="Author's editorial"
          style={{
            ...boxStyle(SLOTS.editorialPhoto),
            // Exact slot rect: no padding/border/margin or max-size clamps.
            display: "block",
            boxSizing: "border-box",
            margin: 0,
            padding: 0,
            border: 0,
            maxWidth: "none",
            maxHeight: "none",
            // Never crop: the whole photo shows, leftover space shows the artwork.
            objectFit: "contain",
            objectPosition: "center",
            transform: `rotate(${SLOTS.editorialPhoto.rotate}deg)`,
            transformOrigin: "center",
            pointerEvents: "none",
          }}
        />
        {data.fresh.slice(0, 3).map((item, i) => (
          <FreshCard key={item.id ?? i} item={item} slot={SLOTS.fresh[i]} />
        ))}
        {data.works.slice(0, 3).map((item, i) => (
          <WorksNote key={item.id ?? i} item={item} slot={SLOTS.works[i]} />
        ))}
      </div>
    </div>
  );
}
