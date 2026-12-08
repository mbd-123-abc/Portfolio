/*Mahika Bagri*/
/*August 10 2026*/

"use client";

import { SLOTS } from "../../lib/portfolio/slots";
import { usePortfolio } from "../../lib/portfolio/usePortfolio";
import { useFitText } from "../../lib/portfolio/fitText";
import { BREAKING_NEWS, EDITORIAL_TEXT } from "./content";
import { FreshCard, WorksNote, boxStyle, TEXT_COLOR, TITLE_FONT_FAMILY, LINE_HEIGHT } from "./cards";

export { BREAKING_NEWS, EDITORIAL_TEXT };

// Spacing of the ruled lines in DailyGrind.png (25.125px of 1536), in cqw.
const EDITORIAL_LINE_CQW = (25.125 / 1536) * 100;
export default function DesktopDailyGrind() {
  const data = usePortfolio();
  const [fitBoxRef, fitTextRef, fitSize] = useFitText(BREAKING_NEWS, { max: 4, min: 0.9, step: 0.05 });
  const [edBoxRef, edTextRef, edSize, edLine] = useFitText(EDITORIAL_TEXT, {
    max: 1.1,
    min: 0.6,
    step: 0.02,
    lineHeight: EDITORIAL_LINE_CQW,
  });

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
