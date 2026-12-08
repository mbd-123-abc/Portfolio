"use client";

import React, { createContext, forwardRef, useContext } from "react";
import {
  CatArtDefs,
  GINGER_COLORS as C,
  OUTLINE,
  OUTLINE_WIDTH,
  TailGradient,
  useCatArtIds,
} from "./catArt";

/**
 * Ginger: a fluffy, round, anxious orange tabby (Requirements 10, 11.4, 13).
 * Art is drawn facing right in a 100 x 90 box with the ground at y = 84.
 * `facing = -1` mirrors only the body group; hearts, purr marks and z marks
 * are drawn outside it so they never flip.
 *
 * Props: pose, facing, size (px width), heart, purr, smiling, className, style, ref.
 */

export const GINGER_POSES = ["walk", "run", "sit", "watch", "curl", "eat", "groom", "stretch", "startled", "bellyUp"];

const PAW = "#5b3220";
const LEG = "#dc8850";
const LEG_FAR = "#c2713f";
const EYE = "#c7d97a";
const PUPIL = "#1d1410";
const NOSE = "#e88a96";
const SW = OUTLINE_WIDTH;

/** Where the head sits in unflipped art; used to place overlays. */
const HEAD_AT = {
  walk: [75, 47],
  run: [80, 48],
  sit: [62, 34],
  watch: [63, 34],
  curl: [60, 66],
  eat: [78, 67],
  groom: [58, 38],
  stretch: [76, 66],
  startled: [74, 50],
  bellyUp: [80, 66],
};

/* ---------- small building blocks ---------- */

function Limb({ d, w = 6, color = LEG }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={OUTLINE} strokeWidth={w + SW * 2} />
      <path d={d} stroke={color} strokeWidth={w} />
    </g>
  );
}

function Paw({ cx, cy, rx = 4.4, ry = 2.8 }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={PAW} stroke={OUTLINE} strokeWidth={SW} />;
}

/** A straight leg with a paw; swings from the top while walking. */
function Leg({ x, y, len, far = false, phase = 0 }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={`ginger-leg ${phase ? "ginger-leg-b" : "ginger-leg-a"}`}>
        <Limb d={`M0 0 L0 ${len}`} w={6.4} color={far ? LEG_FAR : LEG} />
        <Paw cx={0.8} cy={len + 0.6} />
      </g>
    </g>
  );
}

function Stripes({ d, w = 2 }) {
  return (
    <path d={d} fill="none" stroke={C.stripe} strokeWidth={w} strokeLinecap="round" opacity="0.85" />
  );
}

function Tail({ d, ids, rtl = true, className = "ginger-tail ginger-tail-r", bands }) {
  const fill = rtl ? `url(#${ids.tail}R)` : `url(#${ids.tail})`;
  return (
    <g className={className}>
      <path d={d} fill={fill} stroke={OUTLINE} strokeWidth={SW} strokeLinejoin="round" />
      {bands}
    </g>
  );
}

/* ---------- the head ---------- */

/** `smiling` reaches every Head without threading a prop through each pose. */
const SmileContext = createContext(false);

const EYE_GREEN = "#7fcf6e";
const EYE_GREEN_LIGHT = "#c8f0a0";

function Eyes({ mood, clipId }) {
  if (mood === "closed" || mood === "happy") {
    // closed = soft downward arcs (sleep); happy = upward arcs (content)
    const up = mood === "happy";
    const arc = (x) =>
      up ? `M${x - 3.6} 0.6 Q${x} -3.6 ${x + 3.6} 0.6` : `M${x - 3.6} -0.8 Q${x} 2.6 ${x + 3.6} -0.8`;
    return (
      <g fill="none" stroke={OUTLINE} strokeWidth="1.5" strokeLinecap="round">
        <path d={arc(-6.4)} />
        <path d={arc(6.4)} />
      </g>
    );
  }
  const wide = mood === "wide";
  const smile = mood === "smile";
  const rx = wide ? 5.6 : 5;
  const ry = wide ? 6.5 : 5.7;
  const prx = wide ? 3.9 : 3.6;
  const pry = wide ? 5 : 4.5;
  const eye = (x, side) => {
    const body = (
      <g>
        <ellipse cx={x} cy={-1} rx={rx} ry={ry} fill={EYE_GREEN} stroke={OUTLINE} strokeWidth="1.1" />
        {/* glossy lower rim light */}
        <ellipse cx={x} cy={2.2} rx={rx - 1.2} ry={ry - 3.6} fill={EYE_GREEN_LIGHT} opacity="0.75" />
        <ellipse cx={x} cy={-0.6} rx={prx} ry={pry} fill={PUPIL} />
        <circle cx={x + 1.7} cy={-3} r={wide ? 1.9 : 1.7} fill="#fff" />
        <circle cx={x - 1.7} cy={1.6} r="0.85" fill="#fff" />
      </g>
    );
    if (!smile) return body;
    // happy: the lower lid curves up over the eye, softening it
    const id = `${clipId}${side}`;
    const lid = `M${x - 5.4} 1.8 Q${x} -2 ${x + 5.4} 1.8`;
    return (
      <g>
        <clipPath id={id}>
          <path d={`${lid} L${x + 6} -9 L${x - 6} -9 Z`} />
        </clipPath>
        <g clipPath={`url(#${id})`}>{body}</g>
        <path d={lid} fill="none" stroke={OUTLINE} strokeWidth="1.1" strokeLinecap="round" />
      </g>
    );
  };
  return (
    <g>
      {eye(-6.4, "L")}
      {eye(6.4, "R")}
    </g>
  );
}

function Mouth({ mood }) {
  const common = { fill: "none", stroke: OUTLINE, strokeWidth: 1.1, strokeLinecap: "round", strokeLinejoin: "round" };
  if (mood === "wide") {
    // small soft "o"
    return <ellipse cx="0" cy="8.8" rx="1.5" ry="1.9" fill="#7a2f3a" stroke={OUTLINE} strokeWidth="0.9" />;
  }
  if (mood === "smile") {
    return (
      <g>
        <path d="M-4.8 6.8 Q0 14 4.8 6.8 Q0 8.2 -4.8 6.8Z" fill="#8a3342" stroke={OUTLINE} strokeWidth="1" strokeLinejoin="round" />
        <path d="M-1.8 10.4 Q0 8.8 1.8 10.4 Q0 12 -1.8 10.4Z" fill="#f08aa0" />
      </g>
    );
  }
  // tiny ":3" mouth, both curves open upward
  return <path d="M-3.4 7.2 Q-1.7 9.6 0 7.2 Q1.7 9.6 3.4 7.2" {...common} />;
}

/** Head centred on (0,0), about 30 wide. Face is nudged right for a 3/4 look. */
function Head({ ids, mood: baseMood = "open", flick = "a" }) {
  const smiling = useContext(SmileContext);
  const mood = smiling && baseMood !== "closed" && baseMood !== "wide" ? "smile" : baseMood;
  const wide = mood === "wide";
  return (
    <g>
      {/* ears */}
      <g>
        <path d="M-14 -4 L-13 -19.5 Q-8 -18 -2.5 -12 Z" fill={`url(#${ids.body})`} stroke={OUTLINE} strokeWidth={SW} strokeLinejoin="round" />
        <path d="M-11.6 -6 L-11.4 -15.5 Q-8.6 -14.4 -5.6 -11 Z" fill={C.earInner} />
      </g>
      <g className={`ginger-ear ginger-ear-${flick}`}>
        <path d="M14 -4 L13 -19.5 Q8 -18 2.5 -12 Z" fill={`url(#${ids.body})`} stroke={OUTLINE} strokeWidth={SW} strokeLinejoin="round" />
        <path d="M11.6 -6 L11.4 -15.5 Q8.6 -14.4 5.6 -11 Z" fill={C.earInner} />
      </g>
      {/* head with chubby cheek tufts */}
      <path
        d="M-15.5 1 C-16 -9 -8 -14 0 -14 C8 -14 16 -9 15.5 1 C17.5 3 16.5 6 14.5 7 C15 11 8 13.5 0 13.5 C-8 13.5 -15 11 -14.5 7 C-16.5 6 -17.5 3 -15.5 1Z"
        fill={`url(#${ids.body})`}
        stroke={OUTLINE}
        strokeWidth={SW}
        strokeLinejoin="round"
      />
      {/* three short fanned tabby marks on the very top of the head, well above the eyes */}
      <Stripes d="M0 -13.6 L0 -10.2 M-3.4 -13.2 L-4.2 -10.6 M3.4 -13.2 L4.2 -10.6" w={1.5} />
      <Stripes d="M-15 2.4 L-11.6 3 M-14.6 5.6 L-11.6 5.4 M15 2.4 L11.6 3 M14.6 5.6 L11.6 5.4" w={1.3} />
      <g transform="translate(1.2 0)">
        {/* soft pink blush */}
        <ellipse cx="-10.6" cy="5" rx="3" ry="1.9" fill="#f29aa6" opacity="0.4" />
        <ellipse cx="10.6" cy="5" rx="3" ry="1.9" fill="#f29aa6" opacity="0.4" />
        {/* cream muzzle */}
        <path
          d="M-8 6.6 C-8 2.4 -3.6 2.2 0 3.6 C3.6 2.2 8 2.4 8 6.6 C8 11 3.6 12.2 0 12.2 C-3.6 12.2 -8 11 -8 6.6Z"
          fill={`url(#${ids.belly})`}
        />
        <Eyes mood={mood} clipId={`${ids.body}-lid`} />
        <path d="M-1.9 3.4 L1.9 3.4 Q1.9 5.2 0 5.8 Q-1.9 5.2 -1.9 3.4Z" fill={NOSE} stroke={OUTLINE} strokeWidth="0.7" strokeLinejoin="round" />
        {!wide && <path d="M0 5.6 L0 7.2" stroke={OUTLINE} strokeWidth="0.8" strokeLinecap="round" />}
        <Mouth mood={mood} />
        {/* whiskers */}
        <g stroke={OUTLINE} strokeWidth="0.55" strokeLinecap="round" fill="none" opacity="0.75">
          <path d="M-9 6 Q-16 4 -22 3.4 M-9 7.6 Q-16 8 -22 9.4" />
          <path d="M9 6 Q16 4 22 3.4 M9 7.6 Q16 8 22 9.4" />
        </g>
      </g>
    </g>
  );
}

function PlacedHead({ ids, at, mood, rotate = 0, scale = 1, flick }) {
  return (
    <g transform={`translate(${at[0]} ${at[1]}) rotate(${rotate}) scale(${scale})`}>
      <Head ids={ids} mood={mood} flick={flick} />
    </g>
  );
}

/* ---------- poses ---------- */

const bodyFill = (ids) => `url(#${ids.body})`;
const bellyFill = (ids) => `url(#${ids.belly})`;

function Sit({ ids, watch = false, groom = false }) {
  const head = groom ? HEAD_AT.groom : watch ? HEAD_AT.watch : HEAD_AT.sit;
  return (
    <g>
      <Tail
        ids={ids}
        d="M31 82 C14 87 3 73 9 58 C11 52 19 53 18 60 C17 68 23 74 33 74Z"
        bands={<Stripes d="M10 64 Q14 66 18 63 M9.5 58 Q13 60 17.5 57" w={1.6} />}
      />
      <g className="ginger-breathe">
        <path
          d="M31 83 C21 78 21 60 31 52 C40 45 55 44 63 50 C71 58 71 74 67 83 Z"
          fill={bodyFill(ids)}
          stroke={OUTLINE}
          strokeWidth={SW}
          strokeLinejoin="round"
        />
        <Stripes d="M34 53 Q38 58 36 63 M42 48.5 Q46 54 44 59 M50 46.5 Q54 52 53 57" />
        {/* haunch */}
        <path d="M27 72 C26 60 36 58 42 63 C48 68 48 80 44 83 L30 83 C28 80 27 76 27 72Z" fill={bodyFill(ids)} stroke={OUTLINE} strokeWidth={SW} strokeLinejoin="round" />
        <Stripes d="M28.6 67 Q32.6 68.4 33 72 M28 73 Q32 74.4 32.6 78" w={1.6} />
        {/* cream chest */}
        <path d="M58 52 C68 57 70 72 65 83 L56 83 C52 72 52 60 58 52Z" fill={bellyFill(ids)} />
        <Paw cx={43} cy={82} rx={8} ry={3} />
        {groom ? (
          <g>
            <Limb d="M61 66 L58 80" />
            <Paw cx={57.6} cy={82} />
          </g>
        ) : (
          <g>
            <Limb d="M59.5 70 L59.5 80" w={6.4} />
            <Paw cx={60} cy={82} />
          </g>
        )}
        <Limb d="M66.4 70 L66.4 80" w={6.4} />
        <Paw cx={67} cy={82} />
        {groom && (
          <g className="ginger-groom-paw">
            <Limb d="M64 66 L66 47" w={5.6} />
            <Paw cx={66.2} cy={45.4} rx={4.2} ry={3.2} />
          </g>
        )}
      </g>
      <PlacedHead
        ids={ids}
        at={head}
        mood={groom ? "happy" : watch ? "wide" : "open"}
        rotate={groom ? 12 : watch ? -5 : 0}
        flick="a"
      />
    </g>
  );
}

function Stand({ ids, run = false, eat = false }) {
  const dy = eat ? 5 : run ? 2 : 0;
  const len = eat ? 9 : 14;
  const top = 68 + dy;
  return (
    <g>
      <Tail
        ids={ids}
        d={
          run
            ? "M28 58 C17 56 6 55 2 49 C0 44 5 42 8 45 C14 50 22 51 32 52Z"
            : "M28 60 C13 60 6 46 12 33 C15 27 22 29 20 36 C18 44 24 50 32 53Z"
        }
        bands={<Stripes d={run ? "M8 48.5 Q10 52 14 52" : "M12 38 Q16 40 19 37 M13.6 44 Q17 46 21 43"} w={1.6} />}
      />
      <g transform={`translate(${eat ? -4 : run ? 2 : 0} 0)`}>
        {/* far legs */}
        <Leg x={31} y={top} len={len} far phase={1} />
        <Leg x={58} y={top} len={len} far phase={0} />
        <g className={eat ? "" : "ginger-breathe"}>
          <path
            d={`M26 ${60 + dy} C26 ${48 + dy} 40 ${46 + dy} 50 ${47 + dy} C62 ${46 + dy} 70 ${52 + dy} 70 ${62 + dy} C70 ${72 + dy} 62 ${76 + dy} 50 ${76 + dy} C36 ${76 + dy} 26 ${72 + dy} 26 ${60 + dy}Z`}
            fill={bodyFill(ids)}
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          <ellipse cx="50" cy={73 + dy} rx="15" ry="3.6" fill={bellyFill(ids)} opacity="0.95" />
          <Stripes d={`M36 ${48 + dy} Q38 ${54 + dy} 35.5 ${58 + dy} M44 ${46.6 + dy} Q46.4 ${53 + dy} 44 ${58 + dy} M53 ${46.8 + dy} Q55.4 ${53 + dy} 53 ${58 + dy}`} />
          <Stripes d={`M27 ${63 + dy} L32 ${64 + dy} M27.4 ${68 + dy} L32 ${68.4 + dy}`} w={1.6} />
        </g>
        {/* near legs */}
        <Leg x={36} y={top} len={len} phase={0} />
        <Leg x={64} y={top} len={len} phase={1} />
      </g>
      <g className={eat ? "ginger-eat-head" : ""}>
        <PlacedHead
          ids={ids}
          at={run ? HEAD_AT.run : eat ? HEAD_AT.eat : HEAD_AT.walk}
          mood={eat ? "happy" : "open"}
          rotate={eat ? 24 : run ? 4 : 0}
          flick="b"
        />
      </g>
    </g>
  );
}

function Curl({ ids }) {
  return (
    <g>
      <g className="ginger-curl-body">
        <path
          d="M19 77 C15 62 28 48 50 48 C72 48 85 62 81 77 C79 83 70 84.4 50 84.4 C30 84.4 21 83 19 77Z"
          fill={bodyFill(ids)}
          stroke={OUTLINE}
          strokeWidth={SW}
          strokeLinejoin="round"
        />
        <Stripes d="M30 53 Q34 58 32 64 M38 49.6 Q42 55 40 61 M47 48.4 Q51 54 49 60 M24 62 Q29 64 29 69" />
        {/* tail wrapped around the front */}
        <Tail
          ids={ids}
          rtl={false}
          className="ginger-tail-wrap"
          d="M21 78 C30 89 64 90 79 80 C85 76 84 69 79.5 70 C75 76 62 80 50 80 C38 80 28 77 24 72Z"
          bands={<Stripes d="M62 82 Q64 86 68 86 M72 80 Q76 82 78 79" w={1.6} />}
        />
      </g>
      <PlacedHead ids={ids} at={HEAD_AT.curl} mood="closed" rotate={14} scale={0.88} flick="a" />
      {/* paws tucked over the face */}
      <Paw cx={53} cy={76} rx={5.2} ry={3.4} />
      <Paw cx={66} cy={76.6} rx={5.2} ry={3.4} />
    </g>
  );
}

function Stretch({ ids }) {
  return (
    <g>
      <Tail
        ids={ids}
        d="M19 60 C6 56 4 34 12 22 C15 17 21 20 19 26 C15 34 19 46 25 52Z"
        bands={<Stripes d="M8 30 Q12 32 16 29 M6.6 38 Q11 40 15 37" w={1.6} />}
      />
      <Limb d="M26 62 L23.6 79" w={6.8} color={LEG_FAR} />
      <Paw cx={24.4} cy={82} rx={6} ry={3} />
      <g className="ginger-breathe">
        <path
          d="M15 63 C12 48 28 43 38 51 C48 58 60 66 72 70 C77 75 71 83 60 83 C44 81 26 77 18 71Z"
          fill={bodyFill(ids)}
          stroke={OUTLINE}
          strokeWidth={SW}
          strokeLinejoin="round"
        />
        <Stripes d="M26 47 Q29 52 27 56 M34 48.4 Q38 53 36 57 M42 54 Q46 58 44 62" />
        <path d="M44 70 C54 76 62 78 70 78 L60 83 C50 82 44 78 40 74Z" fill={bellyFill(ids)} opacity="0.95" />
      </g>
      <Limb d="M32 64 L31 79" w={6.8} />
      <Paw cx={32} cy={82} rx={6} ry={3} />
      {/* front legs stretched far forward along the ground */}
      <Limb d="M64 78 L88 80" w={6.2} />
      <Paw cx={90} cy={80.8} rx={4.6} ry={3} />
      <PlacedHead ids={ids} at={HEAD_AT.stretch} mood="happy" rotate={10} flick="b" />
    </g>
  );
}

function Startled({ ids }) {
  return (
    <g>
      {/* puffed bottle-brush tail */}
      <Tail
        ids={ids}
        d="M33 72 C21 74 8 66 8 52 C5 48 9 46 7 42 C6 36 12 36 12 31 C16 26 20 31 23 28 C27 30 27 35 30 38 C33 44 31 56 35 62Z"
        bands={<Stripes d="M10 46 Q15 48 19 44 M10.4 38 Q15 40 19 36" w={1.8} />}
      />
      {/* stiff legs */}
      <Leg x={32} y={66} len={16} far phase={0} />
      <Leg x={60} y={66} len={16} far phase={0} />
      {/* raised fur */}
      <path
        d="M36 46 L35 40 L40 43.5 L42 36.6 L46 41.6 L50 35.6 L53 40.6 L58 36.6 L58.6 42.6 L64 41 L62.6 47Z"
        fill={C.bodyDark}
        stroke={OUTLINE}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M29 80 C23 62 30 39 51 39 C69 39 78 56 73 70 C71 76 66 80 60 80 Z"
        fill={bodyFill(ids)}
        stroke={OUTLINE}
        strokeWidth={SW}
        strokeLinejoin="round"
      />
      <Stripes d="M36 45 Q40 52 38 60 M45 41.4 Q49 49 47 58 M54 40.6 Q58 48 56 56" />
      <path d="M52 80 C54 72 60 70 68 71 C68 76 66 80 60 80Z" fill={bellyFill(ids)} />
      <Leg x={38} y={68} len={14} phase={0} />
      <Leg x={67} y={68} len={14} phase={0} />
      <PlacedHead ids={ids} at={HEAD_AT.startled} mood="wide" rotate={-4} scale={1.04} flick="a" />
    </g>
  );
}

function BellyUp({ ids }) {
  return (
    <g>
      <Tail
        ids={ids}
        d="M25 79 C10 85 2 74 8 66 C11 62 16 64 14 68 C13 72 17 75 27 73Z"
        bands={<Stripes d="M8 70 Q12 72 15 70" w={1.6} />}
      />
      {/* hind legs and front legs waving up */}
      <Limb d="M30 66 Q25 58 27 50" w={6} color={LEG_FAR} />
      <Paw cx={27.4} cy={48.6} rx={3.8} ry={3.2} />
      <Limb d="M38 64 Q38 56 42 49" w={6} />
      <Paw cx={42.6} cy={47.6} rx={3.8} ry={3.2} />
      <g className="ginger-breathe">
        <path
          d="M18 71 C16 58 32 54 50 54 C68 54 82 59 80 72 C79 80 66 83 50 83 C32 83 20 80 18 71Z"
          fill={bodyFill(ids)}
          stroke={OUTLINE}
          strokeWidth={SW}
          strokeLinejoin="round"
        />
        {/* soft cream tummy facing up */}
        <path
          d="M28 70 C28 61 40 60 50 60 C62 60 72 62 71 70 C70 77 60 79 50 79 C38 79 28 77 28 70Z"
          fill={bellyFill(ids)}
        />
        <Stripes d="M24 66 L29 68 M24.4 72 L29 72 M76 66 L71 68 M76 72 L71 72" w={1.5} />
      </g>
      <Limb d="M60 64 Q62 56 58 49" w={6} />
      <Paw cx={57.6} cy={47.6} rx={3.8} ry={3.2} />
      <Limb d="M68 66 Q72 58 70 52" w={6} color={LEG_FAR} />
      <Paw cx={70} cy={50.6} rx={3.8} ry={3.2} />
      <PlacedHead ids={ids} at={HEAD_AT.bellyUp} mood="happy" rotate={-14} flick="b" />
    </g>
  );
}

function PoseArt({ pose, ids }) {
  switch (pose) {
    case "walk":
      return <Stand ids={ids} />;
    case "run":
      return <Stand ids={ids} run />;
    case "eat":
      return <Stand ids={ids} eat />;
    case "watch":
      return <Sit ids={ids} watch />;
    case "groom":
      return <Sit ids={ids} groom />;
    case "curl":
      return <Curl ids={ids} />;
    case "stretch":
      return <Stretch ids={ids} />;
    case "startled":
      return <Startled ids={ids} />;
    case "bellyUp":
      return <BellyUp ids={ids} />;
    case "sit":
    default:
      return <Sit ids={ids} />;
  }
}

/* ---------- unflipped overlays ---------- */

function Heart({ x, y, scale = 1, delay = 0 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <g className="ginger-heart" style={{ animationDelay: `${delay}s` }}>
        <path d="M0 4 C-7 -1 -5 -7 0 -3.6 C5 -7 7 -1 0 4Z" fill="#f08aa0" stroke="#b5486a" strokeWidth="0.8" strokeLinejoin="round" />
      </g>
    </g>
  );
}

function PurrMarks({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`} fill="none" stroke={OUTLINE} strokeWidth="0.9" strokeLinecap="round" opacity="0.6">
      <path className="ginger-purr-wave" d="M-3 0 q1.5 -2 3 0 t3 0" />
      <path className="ginger-purr-wave ginger-purr-wave-2" d="M-4 4 q2 -2.4 4 0 t4 0" />
    </g>
  );
}

function Zs({ x, y }) {
  const z = (dx, dy, size, cls) => (
    <text
      key={cls}
      className={`ginger-z ${cls}`}
      x={x + dx}
      y={y + dy}
      fontSize={size}
      fontFamily="Georgia, serif"
      fontStyle="italic"
      fontWeight="700"
      fill={OUTLINE}
      opacity="0.8"
    >
      z
    </text>
  );
  return (
    <g>
      {z(0, 0, 7, "ginger-z-1")}
      {z(7, -7, 9, "ginger-z-2")}
      {z(15, -15, 11, "ginger-z-3")}
    </g>
  );
}

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

const GingerSprite = forwardRef(function GingerSprite(
  { pose = "sit", facing = 1, size = 96, heart = false, purr = false, smiling = false, className = "", style, ...rest },
  ref
) {
  const ids = useCatArtIds();
  const safePose = GINGER_POSES.includes(pose) ? pose : "sit";
  const w = Number.isFinite(size) && size > 0 ? size : 96;
  const right = facing !== -1;
  const [hx, hy] = HEAD_AT[safePose];
  const ox = right ? hx : 100 - hx;
  const classes = [
    "ginger-sprite",
    `ginger-pose-${safePose}`,
    safePose === "walk" || safePose === "run" ? "ginger-moving" : "",
    safePose === "run" ? "ginger-running" : "",
    purr ? "ginger-purring" : "",
    smiling ? "ginger-smiling" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <svg
      ref={ref}
      viewBox="0 0 100 90"
      width={w}
      height={w * 0.9}
      aria-hidden="true"
      focusable="false"
      role="presentation"
      className={classes}
      style={{ overflow: "visible", display: "block", ...style }}
      {...rest}
    >
      <defs>
        <CatArtDefs ids={ids} character="ginger" />
        {/* tails that extend leftward are darkest at their left tip */}
        <TailGradient id={`${ids.tail}R`} x1={1} y1={0.6} x2={0} y2={0.1} />
      </defs>
      <ellipse cx="50" cy="84.4" rx="34" ry="2.4" fill="#3b2418" opacity="0.12" />
      <g transform={right ? undefined : "translate(100 0) scale(-1 1)"}>
        <g filter={`url(#${ids.grain})`}>
          <g className="ginger-body">
            <SmileContext.Provider value={Boolean(smiling)}>
              <PoseArt pose={safePose} ids={ids} />
            </SmileContext.Provider>
          </g>
        </g>
      </g>
      {safePose === "curl" && <Zs x={clamp(ox + 6, 20, 78)} y={hy - 18} />}
      {purr && <PurrMarks x={clamp(ox + (right ? 14 : -14), 10, 90)} y={hy + 6} />}
      {heart && (
        <g>
          <Heart x={clamp(ox - 8, 8, 92)} y={Math.max(hy - 26, 8)} delay={0} />
          <Heart x={clamp(ox + 9, 8, 92)} y={Math.max(hy - 32, 4)} delay={0.6} scale={0.75} />
        </g>
      )}
    </svg>
  );
});

export default GingerSprite;
