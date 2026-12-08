/*Mahika Bagri*/
/*August 10 2026*/

"use client";

import Link from "next/link";
import { useRef } from "react";
import ScrollHint from "../components/ScrollHint.js";
import { MOBILE_ART_WIDTH, MOBILE_ART_HEIGHT, MOBILE_SLOTS, MOBILE_RULE_SPACING } from "../../lib/portfolio/mobileSlots";
import { usePortfolio } from "../../lib/portfolio/usePortfolio";
import { useFitText } from "../../lib/portfolio/fitText";
import { BREAKING_NEWS, EDITORIAL_TEXT } from "./content";
import { FreshCard, WorksNote, boxStyle, TEXT_COLOR, TITLE_FONT_FAMILY } from "./cards";

// Card text sizes are the desktop values times this: titles ~3.3cqw, blurbs ~2.7cqw.
const CARD_SCALE = 3;
const toCqw = (px) => (px / MOBILE_ART_WIDTH) * 100;
const BN_LINE_CQW = toCqw(MOBILE_RULE_SPACING.breakingNews);
const ED_LINE_CQW = toCqw(MOBILE_RULE_SPACING.editorial);

const HEARTS = [
  { x: 14, y: 30, s: 0.9 },
  { x: 40, y: 12, s: 0.7 },
  { x: 84, y: 22, s: 1 },
  { x: 92, y: 62, s: 0.75 },
];

function Heart({ x, y, s }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M0 2 C-5 -2 -3 -6 0 -3 C3 -6 5 -2 0 2 Z"
      fill="#e89aa8"
      stroke={TEXT_COLOR}
      strokeWidth="0.5"
      strokeLinejoin="round"
    />
  );
}

function PaperAirplane({ rect }) {
  return (
    <svg
      role="img"
      aria-label="Paper airplane with hearts"
      viewBox="0 0 100 72"
      preserveAspectRatio="xMidYMid meet"
      style={{
        ...boxStyle(rect, MOBILE_ART_WIDTH, MOBILE_ART_HEIGHT),
        transform: `rotate(${rect.rotate}deg)`,
        transformOrigin: "center",
        pointerEvents: "none",
        overflow: "visible",
      }}
    >
      <g fill="none" stroke={TEXT_COLOR} strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M8 62 C22 70 36 56 30 44 C25 34 40 32 46 42 C52 52 62 36 72 30"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        <path d="M60 36 L92 14 L74 52 L68 40 Z" fill="#fbf1d9" strokeWidth="1.4" />
        <path d="M92 14 L68 40" strokeWidth="1.2" />
        <path d="M68 40 L66 50 L74 52" strokeWidth="1.2" />
      </g>
      {HEARTS.map((h, i) => (
        <Heart key={i} {...h} />
      ))}
    </svg>
  );
}

export default function MobileEntry() {
  const data = usePortfolio();
  const scrollerRef = useRef(null);
  const [bnBoxRef, bnTextRef, bnSize, bnLine] = useFitText(BREAKING_NEWS, {
    max: 4.5,
    min: 3.5,
    step: 0.05,
    lineHeight: BN_LINE_CQW,
  });
  const [edBoxRef, edTextRef, edSize, edLine] = useFitText(EDITORIAL_TEXT, {
    max: 5,
    min: 3.5,
    step: 0.05,
    lineHeight: ED_LINE_CQW,
  });

  return (
    <>
    <ScrollHint hintKey="dailygrind" sides={["down"]} targetRef={scrollerRef} axis="y" />
    <div
      ref={scrollerRef}
      style={{
        height: "100%",
        width: "100%",
        overflowY: "auto",
        overflowX: "hidden",
        background: "#3a2a20",
        display: "flex",
        justifyContent: "center",
      }}
    >
      <Link
        href="/cafe"
        aria-label="Home"
        style={{ position: "fixed", top: 8, left: 8, zIndex: 50, width: 80, display: "block" }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/HomeButton.png" alt="Home" style={{ width: "100%", display: "block" }} />
      </Link>
      <div
        style={{
          position: "relative",
          width: "min(100vw, 480px)",
          flex: "none",
          aspectRatio: `${MOBILE_ART_WIDTH} / ${MOBILE_ART_HEIGHT}`,
          containerType: "inline-size",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/DailyGrindMobile.png"
          alt="The Daily Grind"
          style={{ width: "100%", height: "100%", display: "block" }}
        />
        <PaperAirplane rect={MOBILE_SLOTS.breakingNewsPhoto} />
        <div
          ref={bnBoxRef}
          style={{
            ...boxStyle(MOBILE_SLOTS.breakingNews, MOBILE_ART_WIDTH, MOBILE_ART_HEIGHT),
            overflow: "visible",
            pointerEvents: "none",
          }}
        >
          <div
            ref={bnTextRef}
            style={{
              width: "100%",
              fontFamily: TITLE_FONT_FAMILY,
              fontSize: `${bnSize}cqw`,
              lineHeight: `${bnLine}cqw`,
              overflowWrap: "normal",
              color: TEXT_COLOR,
              textAlign: "left",
            }}
          >
            {BREAKING_NEWS}
          </div>
        </div>
        <div
          ref={edBoxRef}
          style={{
            ...boxStyle(MOBILE_SLOTS.editorial, MOBILE_ART_WIDTH, MOBILE_ART_HEIGHT),
            overflow: "visible",
            pointerEvents: "none",
          }}
        >
          <div
            ref={edTextRef}
            style={{
              width: "100%",
              fontFamily: "var(--font-nunito), sans-serif",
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
            ...boxStyle(MOBILE_SLOTS.editorialPhoto, MOBILE_ART_WIDTH, MOBILE_ART_HEIGHT),
            display: "block",
            boxSizing: "border-box",
            margin: 0,
            padding: 0,
            border: 0,
            maxWidth: "none",
            maxHeight: "none",
            objectFit: "contain",
            objectPosition: "center",
            transform: `rotate(${MOBILE_SLOTS.editorialPhoto.rotate}deg)`,
            transformOrigin: "center",
            pointerEvents: "none",
          }}
        />
        {data.fresh.slice(0, 3).map((item, i) => (
          <FreshCard
            key={item.id ?? i}
            item={item}
            slot={MOBILE_SLOTS.fresh[i]}
            artW={MOBILE_ART_WIDTH}
            artH={MOBILE_ART_HEIGHT}
            scale={CARD_SCALE}
            showBlurb={false}
          />
        ))}
        {data.works.slice(0, 3).map((item, i) => (
          <WorksNote
            key={item.id ?? i}
            item={item}
            slot={MOBILE_SLOTS.works[i]}
            artW={MOBILE_ART_WIDTH}
            artH={MOBILE_ART_HEIGHT}
            scale={CARD_SCALE}
            showBlurb={false}
            fit
          />
        ))}
      </div>
    </div>
    </>
  );
}
