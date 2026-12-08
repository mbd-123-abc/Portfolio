"use client";

import React, { forwardRef } from "react";
import { GrainFilter, useCatArtIds } from "./catArt";

const GINGER_OUT = "#6b2f4f";
const SHADOW_OUT = "#120e0e";

const KIBBLE_FILLS = ["#5a2618", "#7a4030", "#a0482a", "#85594a"];

/** Hand-placed kibble pieces: [cx, cy, r]. */
const GINGER_KIBBLE = [
  [18, 17, 3.3], [25, 16.6, 3.3], [32, 16.8, 3.3], [39, 17, 3.3], [44, 17.6, 2.8],
  [21.5, 12.6, 3.2], [28.5, 12, 3.3], [35.5, 12.6, 3.2], [41, 13.4, 2.8],
  [25, 8.2, 3], [32, 8, 3.1], [37.5, 9.2, 2.7],
  [29, 4.6, 2.6],
];

const SHADOW_KIBBLE = [
  [24, 14.6, 2.6], [30, 13.6, 2.7], [36, 14.4, 2.6], [41, 15.4, 2.3], [27, 11.4, 2.4], [33.5, 11, 2.4],
];

function Kibble({ pieces, stroke, strokeWidth = 0.9 }) {
  return (
    <g stroke={stroke} strokeWidth={strokeWidth}>
      {pieces.map(([cx, cy, r], i) => (
        <g key={i}>
          <circle cx={cx} cy={cy} r={r} fill={KIBBLE_FILLS[i % KIBBLE_FILLS.length]} />
          <circle cx={cx - r * 0.3} cy={cy - r * 0.35} r={r * 0.28} fill="#ffffff" opacity="0.16" stroke="none" />
        </g>
      ))}
    </g>
  );
}

function GingerBowl({ grain }) {
  return (
    <g filter={`url(#${grain})`}>
      <ellipse cx="30" cy="37.2" rx="22" ry="2.2" fill="#5a3a28" opacity="0.18" />
      <Kibble pieces={GINGER_KIBBLE} stroke="#3a160d" />
      {/* body: wider at the rim, narrower at the base */}
      <path
        d="M6 19.5 H54 C53 29 50 34 47.5 35 H12.5 C10 34 7 29 6 19.5 Z"
        fill="#e0b3d6"
        stroke={GINGER_OUT}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* soft right-side shadow */}
      <path d="M46 20.4 H53.2 C52.4 29 49.6 33.6 47.2 34.4 H42 C45 31 46 26 46 20.4 Z" fill="#b27aa8" opacity="0.4" />
      {/* base band */}
      <path d="M11.2 31.4 H48.8 L47.6 35 H12.4 Z" fill="#ef6aa8" stroke={GINGER_OUT} strokeWidth="1.2" strokeLinejoin="round" />
      {/* rim */}
      <rect x="4.6" y="17" width="50.8" height="4.6" rx="2.3" fill="#ef6aa8" stroke={GINGER_OUT} strokeWidth="1.6" />
      <path d="M9 18.6 H24" stroke="#fbc4de" strokeWidth="1" strokeLinecap="round" opacity="0.7" />
      {/* heart */}
      <path
        d="M27 24.4 C27 22.6 29.6 22.4 30 24.4 C30.4 22.4 33 22.6 33 24.4 C33 26.6 30 28.6 30 28.8 C30 28.6 27 26.6 27 24.4 Z"
        fill="#e9f7ee"
        stroke="#c58fb9"
        strokeWidth="0.6"
        strokeLinejoin="round"
      />
    </g>
  );
}

function ShadowBowl({ grain }) {
  return (
    <g filter={`url(#${grain})`}>
      <ellipse cx="31" cy="37.4" rx="21" ry="2" fill="#2a1a14" opacity="0.22" />
      {/* body, slanted 3/4 view */}
      <path
        d="M5 17.5 C5 29 10 35.4 22 35.8 C34 36.2 45 33 51 25 C53.4 22 54.6 19.5 55 17 Z"
        fill="#2a2525"
        stroke={SHADOW_OUT}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* darker lower shade */}
      <path d="M12 31 C20 35 36 35.6 48 28.4 C45 32.6 36 35.8 24 35.8 C17 35.6 13.4 33.6 12 31 Z" fill="#1d1a1a" opacity="0.9" />
      {/* rim outer */}
      <ellipse cx="30" cy="17.4" rx="25" ry="6.4" fill="#3a3434" stroke={SHADOW_OUT} strokeWidth="2.2" />
      {/* inner rim / opening */}
      <ellipse cx="30" cy="17.6" rx="21.4" ry="4.6" fill="#161212" stroke={SHADOW_OUT} strokeWidth="1" />
      {/* kibble inside */}
      <Kibble pieces={SHADOW_KIBBLE} stroke="#120a08" strokeWidth={0.7} />
      {/* front lip of the inner rim hides kibble bottoms */}
      <path d="M9.4 18.6 C14 22.6 46 22.6 50.6 18.6 C46 20.6 14 20.6 9.4 18.6 Z" fill="#3a3434" />
      {/* glossy rim highlights */}
      <path d="M9 15.2 C13 12.2 20 11 26 11" stroke="#8a807c" strokeWidth="1.4" strokeLinecap="round" fill="none" opacity="0.85" />
      <path d="M44 12.2 C47 13 49.4 14.2 51 15.8" stroke="#6f6561" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity="0.7" />
      {/* body gloss */}
      <path d="M9 22 C9.6 26 11.6 29 15 31" stroke="#6a605c" strokeWidth="1.6" strokeLinecap="round" fill="none" opacity="0.7" />
      {/* fish-bone emblem */}
      <g stroke="#ffffff" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M22 28 H38" />
        <path d="M27 28 L25.4 25 M27 28 L25.4 31 M31 28 L29.4 25 M31 28 L29.4 31 M35 28 L33.4 25.4 M35 28 L33.4 30.6" />
        {/* tail */}
        <path d="M38 28 L41 25.6 V30.4 Z" fill="#ffffff" />
        {/* fish head */}
        <path d="M22 28 C22 25.4 19.2 24.6 17.4 26 C16.6 26.8 16.6 29.2 17.4 30 C19.2 31.4 22 30.6 22 28 Z" fill="#ffffff" />
      </g>
      {/* x eye */}
      <path d="M18.4 26.6 L20 28.2 M20 26.6 L18.4 28.2" stroke="#1d1a1a" strokeWidth="0.8" strokeLinecap="round" />
    </g>
  );
}

/** Decorative food bowl shown on the Cafe page. variant: "ginger" | "shadow". */
const FoodBowl = forwardRef(function FoodBowl(
  { variant = "ginger", size = 56, className = "", style, ...rest },
  ref
) {
  const w = Number.isFinite(size) && size > 0 ? size : 56;
  const isShadow = variant === "shadow";
  const ids = useCatArtIds();
  return (
    <svg
      ref={ref}
      viewBox="0 0 60 40"
      width={w}
      height={w * (40 / 60)}
      aria-hidden="true"
      focusable="false"
      role="presentation"
      className={`cat-food-bowl cat-food-bowl--${isShadow ? "shadow" : "ginger"} ${className}`.trim()}
      style={{ display: "block", ...style }}
      {...rest}
    >
      <defs>
        <GrainFilter id={ids.grain} opacity={0.16} />
      </defs>
      {isShadow ? <ShadowBowl grain={ids.grain} /> : <GingerBowl grain={ids.grain} />}
    </svg>
  );
});

export default FoodBowl;
