"use client";

import React, { createContext, forwardRef, useContext } from "react";
import { CatArtDefs, OUTLINE, OUTLINE_WIDTH, SHADOW_COLORS, ref, useCatArtIds } from "./catArt";

/**
 * Shadow: the sleek, unbothered black cat (Requirements 10, 11.6, 13).
 *
 * Painted storybook look: deep brown-black fur with grain, a thin warm
 * outline, soft rim light, tall pointed ears with dark rose insides, very
 * large cream/amber eyes (half-lidded by default) glancing sideways, a tiny
 * pink nose and thin light whiskers.
 *
 * Art is drawn facing right in a 120 x 100 viewBox with the ground at y = 92.
 * `facing: -1` mirrors the body group only; overlays (z marks, purr) are not
 * mirrored. Decorative only (aria-hidden). Animations live in globals.css
 * under the `.shadow-` prefix and are disabled for reduced motion.
 */
export const SHADOW_POSES = ["walk", "sit", "loaf", "sprawl", "eat", "groom", "stretch", "guard", "blink"];

const W = 120;
const H = 100;
const FUR = SHADOW_COLORS.bodyDark;
const FUR_LIGHT = SHADOW_COLORS.bodyLight;
const EAR_INNER = "#6b3a40";
const EYE_CREAM = "#f2d3a0";
const EYE_AMBER = SHADOW_COLORS.eye;
const NOSE = "#e49aa4";
const WHISKER = "#d8cbb8";

/** Head centre per pose, used to place overlays (purr). */
const HEAD_POS = {
  walk: [97, 50],
  sit: [62, 36],
  loaf: [84, 58],
  sprawl: [90, 76],
  eat: [92, 78],
  groom: [60, 42],
  stretch: [104, 78],
  guard: [64, 28],
  blink: [62, 36],
};

/** `content` turns open/half eyes into closed happy arcs without touching each pose. */
const ContentContext = createContext(false);

const originAt = (x, y) => ({ transformOrigin: `${x}px ${y}px`, transformBox: "view-box" });

/** Fur-filled shape: gradient, grain, outline, and a soft rim-light overlay. */
function Fur({ d, ids, rim = true }) {
  return (
    <g>
      <path
        d={d}
        fill={ref(ids.body)}
        stroke={OUTLINE}
        strokeWidth={OUTLINE_WIDTH}
        strokeLinejoin="round"
        filter={ref(ids.grain)}
      />
      {rim && <path d={d} fill={ref(ids.rim)} stroke="none" />}
    </g>
  );
}

/** A tube-like limb or tail: outline stroke under a fur stroke. */
function Tube({ d, w, className, style, color = FUR_LIGHT }) {
  return (
    <g className={className} style={style}>
      <path d={d} fill="none" stroke={OUTLINE} strokeWidth={w + OUTLINE_WIDTH * 1.6} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={SHADOW_COLORS.rim} strokeWidth={0.7} strokeLinecap="round" opacity="0.55" transform={`translate(0 ${-w * 0.28})`} />
    </g>
  );
}

function Eye({ side, state }) {
  const cx = side * 5.8;
  if (state === "content") {
    return (
      <path
        d={`M${cx - 3.8} 2.6 Q${cx} -2.4 ${cx + 3.8} 2.6`}
        fill="none"
        stroke="#e6cf9f"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    );
  }
  if (state === "closed") {
    return (
      <path
        d={`M${cx - 3.6} 1.4 Q${cx} 4.6 ${cx + 3.6} 1.4`}
        fill="none"
        stroke="#c9b38a"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
    );
  }
  return (
    <g>
      <circle cx={cx} cy="1" r="4.5" fill={EYE_CREAM} stroke="#1a110e" strokeWidth="0.6" />
      <circle cx={cx} cy="1" r="3.6" fill={EYE_AMBER} opacity="0.45" />
      {/* pupils glance to the side (right) */}
      <ellipse cx={cx + 1.7} cy="1.2" rx="1.7" ry="2.9" fill="#140d0b" />
      <circle cx={cx + 0.9} cy="-0.3" r="0.9" fill="#fff8ea" />
      {state === "half" && (
        <path
          d={`M${cx - 4.6} 0.6 A4.6 4.6 0 0 1 ${cx + 4.6} 0.6 Q${cx} 2 ${cx - 4.6} 0.6 Z`}
          fill="#241a16"
          stroke="#1a110e"
          strokeWidth="0.5"
          strokeLinejoin="round"
        />
      )}
    </g>
  );
}

/** Round head with tall ears, drawn around (0,0) and placed with a transform. */
function Head({ x, y, rot = 0, eyes: baseEyes = "half", ids, className, style }) {
  const content = useContext(ContentContext);
  const eyes = content && baseEyes !== "closed" ? "content" : baseEyes;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <g className={className} style={style}>
        {/* ears */}
        <path d="M-13 -3 C-14 -11 -12 -19 -9.5 -26 C-4 -22 -1 -16 1 -10 Z" fill={FUR_LIGHT} stroke={OUTLINE} strokeWidth={OUTLINE_WIDTH} strokeLinejoin="round" />
        <path d="M-10.8 -6 C-11.2 -12 -10.4 -17 -9.4 -21 C-6.4 -18 -4.4 -14 -3.4 -10 Z" fill={EAR_INNER} />
        <g className="shadow-ear" style={originAt(8, -8)}>
          <path d="M13 -3 C14 -11 12 -19 9.5 -26 C4 -22 1 -16 -1 -10 Z" fill={FUR_LIGHT} stroke={OUTLINE} strokeWidth={OUTLINE_WIDTH} strokeLinejoin="round" />
          <path d="M10.8 -6 C11.2 -12 10.4 -17 9.4 -21 C6.4 -18 4.4 -14 3.4 -10 Z" fill={EAR_INNER} />
        </g>
        {/* head with cheek fluff */}
        <path
          d="M-14.5 1 C-14.5 -8 -8 -12.5 0 -12.5 C8 -12.5 14.5 -8 14.5 1 C14.5 4 16.8 6.4 15.6 8.2 C14.6 8.4 14 9.8 12.2 9.8 C9.6 12.4 4.5 13 0 13 C-4.5 13 -9.6 12.4 -12.2 9.8 C-14 9.8 -14.6 8.4 -15.6 8.2 C-16.8 6.4 -14.5 4 -14.5 1 Z"
          fill={ref(ids.body)}
          stroke={OUTLINE}
          strokeWidth={OUTLINE_WIDTH}
          strokeLinejoin="round"
          filter={ref(ids.grain)}
        />
        <path d="M-13 -2 C-12 -8 -7 -11 0 -11 C7 -11 12 -8 13 -2" fill="none" stroke={SHADOW_COLORS.rim} strokeWidth="0.8" strokeLinecap="round" opacity="0.7" />
        {/* eyes */}
        <g className={eyes === "closed" ? undefined : "shadow-eyes"}>
          <Eye side={-1} state={eyes} />
          <Eye side={1} state={eyes} />
        </g>
        {/* nose, mouth, whiskers */}
        <path d="M-1.7 5.6 L1.7 5.6 L0 7.5 Z" fill={NOSE} stroke="#a2616b" strokeWidth="0.3" strokeLinejoin="round" />
        <path d="M0 7.5 L0 8.7 M0 8.7 Q-1.8 10.2 -3.6 9.2 M0 8.7 Q1.8 10.2 3.6 9.2" fill="none" stroke="#7a6558" strokeWidth="0.6" strokeLinecap="round" />
        <path
          d="M-8 7 L-21 4.6 M-8 8.4 L-21 9 M-7.6 9.6 L-19 13 M8 7 L21 4.6 M8 8.4 L21 9 M7.6 9.6 L19 13"
          fill="none"
          stroke={WHISKER}
          strokeWidth="0.5"
          strokeLinecap="round"
          opacity="0.6"
        />
      </g>
    </g>
  );
}

function Paw({ cx, cy, rx = 5.2, ry = 2.8 }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={FUR_LIGHT} stroke={OUTLINE} strokeWidth={OUTLINE_WIDTH} />;
}

function Leg({ hipX, hipY = 70, len = 22, w = 5, cls }) {
  return (
    <Tube
      d={`M${hipX} ${hipY} L${hipX} ${hipY + len}`}
      w={w}
      className={cls}
      style={originAt(hipX, hipY)}
    />
  );
}

/** Pose renderers return the flippable body group's children. */
const POSE_ART = {
  walk: (ids) => (
    <>
      <Tube d="M28 58 C14 62 8 54 6 42" w={4.2} className="shadow-tail" style={originAt(28, 58)} />
      <Leg hipX={38} cls="shadow-leg-b" />
      <Leg hipX={74} cls="shadow-leg-a" />
      <Fur ids={ids} d="M24 60 C24 49 44 45 66 47 C84 49 94 55 92 64 C90 72 70 75 50 75 C32 75 24 71 24 60 Z" />
      <Leg hipX={48} cls="shadow-leg-a" />
      <Leg hipX={84} cls="shadow-leg-b" />
      <Head x={97} y={50} rot={4} ids={ids} />
    </>
  ),
  sit: (ids) => (
    <>
      <Tube d="M40 90 C26 93 16 87 19 76" w={5} className="shadow-tail" style={originAt(40, 90)} />
      <Fur ids={ids} d="M38 92 C32 76 38 56 52 48 C60 44 70 48 74 58 C80 70 80 84 78 92 Z" />
      <ellipse cx="46" cy="80" rx="13" ry="12" fill={FUR_LIGHT} opacity="0.55" />
      <Paw cx={70} cy={90} />
      <Paw cx={52} cy={91} rx={6} />
      <Head x={62} y={36} ids={ids} />
    </>
  ),
  blink: (ids) => (
    <>
      <Tube d="M40 90 C26 93 16 87 19 76" w={5} className="shadow-tail" style={originAt(40, 90)} />
      <Fur ids={ids} d="M38 92 C32 76 38 56 52 48 C60 44 70 48 74 58 C80 70 80 84 78 92 Z" />
      <ellipse cx="46" cy="80" rx="13" ry="12" fill={FUR_LIGHT} opacity="0.55" />
      <Paw cx={70} cy={90} />
      <Paw cx={52} cy={91} rx={6} />
      <Head x={62} y={36} ids={ids} eyes="closed" />
    </>
  ),
  loaf: (ids) => (
    <>
      <Fur ids={ids} d="M28 92 C24 74 40 62 62 62 C86 62 98 74 94 92 Z" />
      <Tube d="M30 89 C50 96 78 96 94 90" w={4.6} className="shadow-tail" style={originAt(30, 89)} />
      <Paw cx={92} cy={91} rx={6} />
      <Head x={84} y={58} rot={-2} ids={ids} />
    </>
  ),
  sprawl: (ids) => (
    <>
      <Tube d="M22 80 C10 86 10 94 15 99" w={4.2} className="shadow-tail" style={originAt(22, 80)} />
      <Tube d="M32 84 C42 91 54 92 64 90" w={6} />
      <Fur ids={ids} d="M16 88 C14 70 40 62 66 66 C90 68 100 78 96 90 C80 94 40 96 16 88 Z" />
      <Tube d="M78 84 C80 90 80 94 79 99" w={5} />
      <Paw cx={79} cy={98} rx={4.6} ry={2.4} />
      <Head x={91} y={76} rot={14} ids={ids} eyes="closed" />
    </>
  ),
  eat: (ids) => (
    <>
      <Tube d="M26 78 C14 78 10 68 14 58" w={4.4} className="shadow-tail" style={originAt(26, 78)} />
      <Fur ids={ids} d="M24 92 C20 70 36 54 58 54 C74 54 82 62 84 72 L82 92 Z" />
      <Paw cx={78} cy={91} />
      <Head x={94} y={78} rot={38} ids={ids} eyes="closed" className="shadow-eat" style={originAt(0, 0)} />
    </>
  ),
  groom: (ids) => (
    <>
      <Tube d="M40 90 C26 93 16 87 19 76" w={5} className="shadow-tail" style={originAt(40, 90)} />
      <Fur ids={ids} d="M38 92 C32 76 38 58 52 52 C60 48 70 52 74 60 C80 70 80 84 78 92 Z" />
      <ellipse cx="46" cy="80" rx="13" ry="12" fill={FUR_LIGHT} opacity="0.55" />
      <Paw cx={70} cy={90} />
      <Tube d="M52 76 C58 68 62 60 64 52" w={6.4} className="shadow-groom" style={originAt(52, 76)} />
      <Head x={62} y={42} rot={-12} ids={ids} eyes="closed" />
    </>
  ),
  stretch: (ids) => (
    <>
      <Tube d="M18 52 C8 42 10 26 18 12" w={4.4} className="shadow-tail" style={originAt(18, 52)} />
      <Tube d="M24 62 L24 92" w={6} />
      <Fur ids={ids} d="M14 50 C26 44 50 56 76 72 C86 78 96 80 100 86 L96 92 C80 92 70 90 60 84 C42 76 24 72 18 66 C14 62 12 56 14 50 Z" />
      <Tube d="M84 88 L110 91" w={5} />
      <Paw cx={112} cy={91.5} rx={4.4} ry={2.6} />
      <path d="M18 49 C32 44 52 56 74 70" fill="none" stroke="#e8dccb" strokeWidth="0.8" strokeLinecap="round" opacity="0.5" />
      <Head x={102} y={76} rot={24} ids={ids} eyes="closed" />
    </>
  ),
  guard: (ids) => (
    <>
      <Tube d="M46 90 C32 94 20 88 17 76" w={5} className="shadow-tail-flick" style={originAt(46, 90)} />
      <Fur ids={ids} d="M46 92 C42 74 46 52 56 44 C62 40 68 42 72 48 C78 58 80 76 78 92 Z" />
      <Tube d="M62 62 L62 90" w={5.4} />
      <Paw cx={62} cy={91} />
      <Paw cx={74} cy={91} />
      <Head x={64} y={30} ids={ids} eyes="open" />
    </>
  ),
};

function ZMarks({ x, y }) {
  return (
    <g fill="#d8cbb8" fontFamily="Georgia, serif" fontStyle="italic" fontWeight="bold">
      <text className="shadow-z" x={x} y={y} fontSize="9">z</text>
      <text className="shadow-z shadow-z2" x={x + 7} y={y - 9} fontSize="12">Z</text>
    </g>
  );
}

function PurrMarks({ x, y }) {
  return (
    <g fill="none" stroke="#d8cbb8" strokeWidth="0.9" strokeLinecap="round">
      <path className="shadow-purr" d={`M${x - 22} ${y - 6} q-3 3 0 6 q3 3 0 6`} />
      <path className="shadow-purr shadow-purr2" d={`M${x + 22} ${y - 6} q3 3 0 6 q-3 3 0 6`} />
    </g>
  );
}

const ShadowSprite = forwardRef(function ShadowSprite(
  { pose = "sit", facing = 1, size = 96, purr = false, content = false, className, style, ...rest },
  svgRef
) {
  const ids = useCatArtIds();
  const key = POSE_ART[pose] ? pose : "sit";
  const flip = facing === -1;
  const [hx, hy] = HEAD_POS[key];
  const ox = (x) => (flip ? W - x : x);

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${W} ${H}`}
      width={size}
      height={(size * H) / W}
      aria-hidden="true"
      focusable="false"
      data-pose={key}
      className={["shadow-sprite", `shadow-pose-${key}`, content ? "shadow-content" : "", className].filter(Boolean).join(" ")}
      style={{ overflow: "visible", ...style }}
      {...rest}
    >
      <defs>
        <CatArtDefs ids={ids} character="shadow" />
      </defs>
      <g transform={flip ? `translate(${W} 0) scale(-1 1)` : undefined}>
        <ellipse cx="58" cy="94" rx="40" ry="3" fill="#000" opacity="0.18" />
        <ContentContext.Provider value={Boolean(content)}>
          <g className="shadow-breathe">{POSE_ART[key](ids)}</g>
        </ContentContext.Provider>
      </g>
      {key === "sprawl" && <ZMarks x={ox(hx) + (flip ? -26 : 8)} y={hy - 18} />}
      {purr && <PurrMarks x={ox(hx)} y={hy} />}
    </svg>
  );
});

export default ShadowSprite;
