/*Mahika Bagri*/
/*August 10 2026*/

"use client";

import { useState } from "react";
import { ART_WIDTH as ART_WIDTH_PX, ART_HEIGHT as ART_HEIGHT_PX, toPercent } from "../../lib/portfolio/slots";
import { safeImageSrc, safeUrl } from "../../lib/portfolio/sanitize";
import { useFitText } from "../../lib/portfolio/fitText";

// Colour of the printed text, shared with the headline and editorial text.
export const TEXT_COLOR = "#5a4636";
export function boxStyle(rect, artW = ART_WIDTH_PX, artH = ART_HEIGHT_PX) {
  const p = toPercent(rect, artW, artH);
  return {
    position: "absolute",
    left: `${p.left}%`,
    top: `${p.top}%`,
    width: `${p.width}%`,
    height: `${p.height}%`,
  };
}

export function linkStyle(rect, artW = ART_WIDTH_PX, artH = ART_HEIGHT_PX) {
  return {
    ...boxStyle(rect, artW, artH),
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

export const TITLE_FONT_FAMILY = "var(--font-permanentMarker), cursive";

const TITLE_FONT_CQW = 1.1;
const BLURB_FONT_CQW = 0.9;
export const LINE_HEIGHT = 1.15;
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

function CardText({ rect, title, blurb, maxBlurbLines, artW, artH, scale }) {
  const hasBlurb = typeof blurb === "string" && blurb.trim() !== "";
  const titleLines = titleLineLimit(hasBlurb);
  const fontSize = titleFontSize(title) * scale;
  const blurbFont = BLURB_FONT_CQW * scale;
  const gap = BLURB_GAP_CQW * scale;
  const widthCqw = (rect.w / artW) * ART_WIDTH_CQW;
  const heightCqw = (rect.h / artW) * ART_WIDTH_CQW;
  // Break inside words only when one word is longer than a line.
  const longWord = String(title)
    .split(/\s+/)
    .some((w) => w.length * fontSize * CHAR_WIDTH_BOLD > widthCqw);
  const usedTitleLines = Math.min(
    titleLines,
    estimateLines(title, fontSize, CHAR_WIDTH_BOLD, widthCqw),
  );
  // The blurb gets the lines left under the title.
  const leftCqw = heightCqw - usedTitleLines * fontSize * LINE_HEIGHT - gap;
  const blurbLines = Math.max(
    1,
    Math.min(maxBlurbLines, Math.floor(leftCqw / (blurbFont * LINE_HEIGHT))),
  );
  return (
    <div
      style={{
        ...boxStyle(rect, artW, artH),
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
            fontSize: `${blurbFont}cqw`,
            marginTop: `${gap}cqw`,
          }}
        >
          {blurb}
        </div>
      ) : null}
    </div>
  );
}

export function CardImage({ src, rect, artW = ART_WIDTH_PX, artH = ART_HEIGHT_PX }) {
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
        ...boxStyle(insetRect(rect), artW, artH),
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
export function PrivateMark({ rect, artW = ART_WIDTH_PX, artH = ART_HEIGHT_PX }) {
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
        ...boxStyle({ x: cx - size / 2, y: cy - size / 2, w: size, h: size }, artW, artH),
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

function CardVisual({ item, rect, artW, artH }) {
  if (item.private === true && !safeImageSrc(item.image)) return <PrivateMark rect={rect} artW={artW} artH={artH} />;
  return <CardImage src={item.image} rect={rect} artW={artW} artH={artH} />;
}

/** `showBlurb={false}` omits the blurb and lays the title out as if there were none.
 *  `artW`/`artH` are the pixel size of the artwork the slot was measured on.
 *  `scale` multiplies the text sizes (1 = desktop values). */
export function FreshCard({ item, slot, artW = ART_WIDTH_PX, artH = ART_HEIGHT_PX, scale = 1, showBlurb = true }) {
  if (!item || typeof item.title !== "string") return null;
  const url = safeUrl(item.url);
  const blurb = showBlurb ? item.blurb : undefined;
  return (
    <>
      <CardVisual item={item} rect={slot.image} artW={artW} artH={artH} />
      <CardText rect={slot.text} title={item.title} blurb={blurb} maxBlurbLines={2} artW={artW} artH={artH} scale={scale} />
      {url ? (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Read ${item.title}`}
          style={linkStyle(slot.read, artW, artH)}
        />
      ) : null}
    </>
  );
}
/** Smallest rect containing both rects. */
export function unionRect(a, b) {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
}

// Share of the merged box (from the top) taken by the incognito icon.
const PRIVATE_ICON_SHARE = 0.45;

/** Title (and blurb) shrunk to fit the rect: no clamp, no ellipsis, overflow visible. */
function FitText({ rect, title, blurb, artW, artH, scale }) {
  const hasBlurb = typeof blurb === "string" && blurb.trim() !== "";
  const maxCqw = TITLE_FONT_CQW * scale;
  const [boxRef, textRef, size] = useFitText(`${title}\n${hasBlurb ? blurb : ""}`, {
    max: maxCqw,
    min: 0.9,
    step: 0.05,
  });
  return (
    <div
      ref={boxRef}
      style={{
        ...boxStyle(rect, artW, artH),
        overflow: "visible",
        color: TEXT_COLOR,
        textAlign: "center",
        pointerEvents: "none",
      }}
    >
      <div
        ref={textRef}
        style={{
          width: "100%",
          fontSize: `${size}cqw`,
          lineHeight: LINE_HEIGHT,
          overflowWrap: "break-word",
        }}
      >
        <div style={{ fontFamily: TITLE_FONT_FAMILY, fontWeight: 700 }}>{title}</div>
        {hasBlurb ? <div style={{ fontSize: "0.8em" }}>{blurb}</div> : null}
      </div>
    </div>
  );
}

/** `fit` (mobile): titles shrink to fit instead of clamping, and a note without
 *  an image uses its image rect and text rect together. */
export function WorksNote({ item, slot, artW = ART_WIDTH_PX, artH = ART_HEIGHT_PX, scale = 1, fit = false, showBlurb = true }) {
  if (!item || typeof item.title !== "string") return null;
  const url = safeUrl(item.url);
  const blurb = showBlurb ? item.blurb : undefined;
  if (fit) {
    const hasImage = Boolean(safeImageSrc(item.image));
    const isPrivate = item.private === true && !hasImage;
    const merged = unionRect(slot.image, slot.text);
    let textRect = slot.text;
    let visual = <CardImage src={item.image} rect={slot.image} artW={artW} artH={artH} />;
    if (!hasImage) {
      if (isPrivate) {
        const iconH = merged.h * PRIVATE_ICON_SHARE;
        visual = <PrivateMark rect={{ ...merged, h: iconH }} artW={artW} artH={artH} />;
        textRect = { ...merged, y: merged.y + iconH, h: merged.h - iconH };
      } else {
        visual = null;
        textRect = merged;
      }
    }
    return (
      <>
        {visual}
        <FitText rect={textRect} title={item.title} blurb={blurb} artW={artW} artH={artH} scale={scale} />
        {url ? (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${item.title}`}
            style={linkStyle(slot.label, artW, artH)}
          />
        ) : null}
      </>
    );
  }
  return (
    <>
      <CardVisual item={item} rect={slot.image} artW={artW} artH={artH} />
      <CardText rect={slot.text} title={item.title} blurb={blurb} maxBlurbLines={3} artW={artW} artH={artH} scale={scale} />
      {url ? (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${item.title}`}
          style={linkStyle(slot.label, artW, artH)}
        />
      ) : null}
    </>
  );
}
