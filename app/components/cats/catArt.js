"use client";

import React, { useId } from "react";

/**
 * Shared painted-look SVG defs for the cat sprites (Requirement 13).
 *
 * Usage inside a sprite <svg>:
 *   const ids = useCatArtIds();           // unique per instance
 *   <defs><CatArtDefs ids={ids} character="ginger" /></defs>
 *   <ellipse fill={`url(#${ids.body})`} filter={`url(#${ids.grain})`} stroke={OUTLINE} strokeWidth={OUTLINE_WIDTH} />
 *
 * All ids are derived from React's useId, so two sprites on one page never
 * collide.
 */

export const OUTLINE = "#3b2418";
export const OUTLINE_WIDTH = 1.5;

export const GINGER_COLORS = {
  bodyLight: "#e9a46a",
  bodyDark: "#d9824a",
  cream: "#f8dcc0",
  tailDark: "#5a2414",
  stripe: "#b25a2c",
  earInner: "#f1b79a",
};

export const SHADOW_COLORS = {
  bodyLight: "#2c211c",
  bodyDark: "#1f1714",
  rim: "#4a3a33",
  eye: "#e8c34a",
  earInner: "#4a3030",
};

export const CAT_COLORS = { ginger: GINGER_COLORS, shadow: SHADOW_COLORS };

/** Strip characters that are not valid in an SVG id / url() reference. */
function safeId(raw) {
  return String(raw).replace(/[^a-zA-Z0-9_-]/g, "");
}

/** Unique id set for one sprite instance. */
export function useCatArtIds() {
  const base = safeId(useId());
  return catArtIds(`cat${base}`);
}

/** Pure helper (testable without React) building the id set from a prefix. */
export function catArtIds(prefix) {
  const p = safeId(prefix);
  return {
    grain: `${p}-grain`,
    soft: `${p}-soft`,
    body: `${p}-body`,
    belly: `${p}-belly`,
    rim: `${p}-rim`,
    tail: `${p}-tail`,
  };
}

/** Subtle paper/paint grain composited onto the source alpha only. */
export function GrainFilter({ id, baseFrequency = 0.9, opacity = 0.22 }) {
  return (
    <filter id={id} x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency={baseFrequency} numOctaves="2" seed="7" result="noise" />
      <feColorMatrix
        in="noise"
        type="matrix"
        values={`0 0 0 0 0.16  0 0 0 0 0.09  0 0 0 0 0.05  0 0 0 ${opacity * 2.4} ${-opacity * 0.9}`}
        result="speckle"
      />
      <feComposite in="speckle" in2="SourceAlpha" operator="in" result="grainClipped" />
      <feMerge>
        <feMergeNode in="SourceGraphic" />
        <feMergeNode in="grainClipped" />
      </feMerge>
    </filter>
  );
}

/** Slightly softened edges so shapes read as painted, not vector-sharp. */
export function SoftEdgeFilter({ id, blur = 0.35 }) {
  return (
    <filter id={id} x="-5%" y="-5%" width="110%" height="110%">
      <feMorphology in="SourceGraphic" operator="dilate" radius="0.15" result="fat" />
      <feGaussianBlur in="fat" stdDeviation={blur} />
    </filter>
  );
}

/** Radial body gradient: lit from the upper-left, darker toward the edge. */
export function BodyGradient({ id, character = "ginger" }) {
  const c = character === "shadow" ? SHADOW_COLORS : GINGER_COLORS;
  return (
    <radialGradient id={id} cx="38%" cy="32%" r="75%" fx="34%" fy="28%">
      <stop offset="0%" stopColor={c.bodyLight} />
      <stop offset="100%" stopColor={c.bodyDark} />
    </radialGradient>
  );
}

/** Cream chest/belly/muzzle gradient for Ginger. */
export function BellyGradient({ id }) {
  return (
    <radialGradient id={id} cx="50%" cy="40%" r="70%">
      <stop offset="0%" stopColor="#fdeedd" />
      <stop offset="100%" stopColor={GINGER_COLORS.cream} />
    </radialGradient>
  );
}

/** Shadow's rim light: transparent in the middle, glowing at the edge. */
export function RimLightGradient({ id }) {
  return (
    <radialGradient id={id} cx="50%" cy="50%" r="50%">
      <stop offset="70%" stopColor={SHADOW_COLORS.rim} stopOpacity="0" />
      <stop offset="100%" stopColor={SHADOW_COLORS.rim} stopOpacity="0.9" />
    </radialGradient>
  );
}

/** Ginger's tail: orange at the root darkening to deep brown at the tip. */
export function TailGradient({ id, x1 = 0, y1 = 0, x2 = 1, y2 = 0 }) {
  return (
    <linearGradient id={id} x1={x1} y1={y1} x2={x2} y2={y2}>
      <stop offset="0%" stopColor={GINGER_COLORS.bodyDark} />
      <stop offset="65%" stopColor="#9a4a26" />
      <stop offset="100%" stopColor={GINGER_COLORS.tailDark} />
    </linearGradient>
  );
}

/**
 * All shared defs for one character. Render inside <defs>.
 * `ids` comes from useCatArtIds().
 */
export function CatArtDefs({ ids, character = "ginger" }) {
  return (
    <>
      <GrainFilter id={ids.grain} />
      <SoftEdgeFilter id={ids.soft} />
      <BodyGradient id={ids.body} character={character} />
      {character === "shadow" ? (
        <RimLightGradient id={ids.rim} />
      ) : (
        <>
          <BellyGradient id={ids.belly} />
          <TailGradient id={ids.tail} />
        </>
      )}
    </>
  );
}

/** Convenience: build url(#id) references. */
export const ref = (id) => `url(#${id})`;
