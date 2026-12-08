// Pure simulation core for the secret-code cats. `rng` is a function
// returning a number in [0, 1).
import {
  BEHAVIOR_DURATIONS_MS,
  WALK_SPEED_PX_PER_S,
  SUDDEN_MOVE_PX_PER_S,
  APPROACH_BACKOFF_FACTOR,
  GUARD_WALK_CAP_MS,
  STARTLE_RUN_CAP_MS,
  STARTLE_COOLDOWN_MS,
  APPROACH_HOLD_MS,
  APPROACH_COOLDOWN_MS,
  PET_MS,
  TAP_PET_MS,
  BELLY_UP_CHANCE,
  SHADOW_BLINK_NEAR_PX,
  SHADOW_BLINK_EVERY_MS,
  SHADOW_BLINK_MS,
  SHADOW_PET_MS,
  SHADOW_PET_COOLDOWN_MS,
  STARTLE_RUN_STOP_PX,
} from "./constants";
import { clampToBounds, roamBounds, catSizeFor } from "./bounds";
import { CHARACTERS, characterForId, sleepSurfaceIds } from "./characters";
import {
  SURFACES,
  BOWLS,
  artRect,
  toScreen,
  toArt,
  pxScale,
  getSurface,
  clampU,
  nearestSurface,
  pointOnSurface,
  catSizeForRect,
  ART_ASPECT,
} from "./cafeArt";

export { clampToBounds, roamBounds };

export const PALETTES = ["ginger", "gray"];

// Safe rng read: always a finite number in [0, 1).
function rand(rng) {
  const r = typeof rng === "function" ? rng() : 0;
  if (!Number.isFinite(r)) return 0;
  return Math.min(Math.max(r, 0), 1 - Number.EPSILON);
}

function between(min, max, rng) {
  return min + rand(rng) * (max - min);
}

/**
 * Pick the next behavior by character weights. Never equals `prev`; only
 * behaviors with positive weight; never "eat" off the cafe page (the bowls
 * only exist there).
 */
export function chooseBehavior(prev, character, zone, rng) {
  const weights = (CHARACTERS[character] || CHARACTERS.ginger).weights;
  const options = Object.keys(weights).filter(
    (b) => b !== prev && weights[b] > 0 && !(b === "eat" && zone !== "cafe")
  );
  const total = options.reduce((sum, b) => sum + weights[b], 0);
  let r = rand(rng) * total;
  for (const b of options) {
    r -= weights[b];
    if (r < 0) return b;
  }
  return options[options.length - 1];
}

/** Duration in ms for a behavior, from the ranges in constants. Roam has none (0). */
export function behaviorDuration(behavior, rng) {
  const range = BEHAVIOR_DURATIONS_MS[behavior];
  if (!range) return 0;
  return between(range[0], range[1], rng);
}

/** Random sleep spot (top-left position) inside the roam bounds (edge zone). */
export function pickSleepSpot(zone, viewport, catSize, rng) {
  const b = roamBounds(zone, viewport, catSize);
  return {
    x: between(b.minX, b.maxX, rng),
    y: between(b.minY, b.maxY, rng),
  };
}

/** Random roam target inside the roam bounds (edge zone). */
export function pickRoamTarget(zone, viewport, catSize, rng) {
  return pickSleepSpot(zone, viewport, catSize, rng);
}

// --- Cafe targets (surface-based) -----------------------------------------

function rectFor(world) {
  return world.artRect || artRect({ width: world.viewport?.w, height: world.viewport?.h });
}

// On mobile the art scrolls sideways: clip surfaces to the part of the art
// currently on screen so cats prefer spots the visitor can see. Falls back to
// the full list when nothing is visible.
function visibleSurfaces(surfaces, world, rect) {
  const vw = world.viewport?.w || 0;
  if (!world.isMobile || !(vw > 0) || !(rect.width > 0)) return surfaces;
  const margin = 0.02;
  const lo = (0 - rect.left) / rect.width + margin;
  const hi = (vw - rect.left) / rect.width - margin;
  const clipped = [];
  for (const s of surfaces) {
    const u0 = Math.max(s.u0, lo);
    const u1 = Math.min(s.u1, hi);
    if (u0 <= u1) clipped.push({ ...s, u0, u1 });
  }
  return clipped.length > 0 ? clipped : surfaces;
}

// Top-left position for a cat of `size` standing at art point `pt`.
function standAt(pt, rect, size) {
  const s = toScreen(pt, rect);
  return { x: s.x - size / 2, y: s.y - size };
}

// Feet point (screen px) of a cat.
function feetOf(cat) {
  return { x: cat.pos.x + (cat.size || 0) / 2, y: cat.pos.y + (cat.size || 0) };
}

// Art point of the feet of a cat whose top-left is `topLeft`.
function artPointOfTopLeft(topLeft, size, rect) {
  return toArt({ x: topLeft.x + size / 2, y: topLeft.y + size }, rect);
}

// Snap an art point onto its nearest walkable surface: {u, v, surfaceId}.
function snapToSurface(pt) {
  const surf = nearestSurface(pt) || SURFACES[0];
  const p = pointOnSurface(surf, pt.u);
  return { u: p.u, v: p.v, surfaceId: surf.id };
}

function surfacesByIds(ids) {
  if (!ids) return SURFACES;
  return ids.map(getSurface).filter(Boolean);
}

function randomSurfacePoint(surfaces, rng) {
  const surf = surfaces[Math.floor(rand(rng) * surfaces.length)];
  return { u: between(surf.u0, surf.u1, rng), v: surf.v };
}

// Random point on one of `surfaces` within `radiusPx` (screen) of `feet`.
// Falls back to the nearest point on those surfaces when none is in range.
function pointNear(surfaces, feet, radiusPx, rect, rng) {
  const spans = [];
  for (const s of surfaces) {
    const sy = rect.top + s.v * rect.height;
    const dy = Math.abs(sy - feet.y);
    if (dy > radiusPx) continue;
    const half = Math.sqrt(radiusPx * radiusPx - dy * dy);
    const uLo = Math.max(s.u0, (feet.x - half - rect.left) / rect.width);
    const uHi = Math.min(s.u1, (feet.x + half - rect.left) / rect.width);
    if (uLo <= uHi) spans.push({ s, uLo, uHi });
  }
  if (spans.length > 0) {
    const sp = spans[Math.floor(rand(rng) * spans.length)];
    return { u: between(sp.uLo, sp.uHi, rng), v: sp.s.v };
  }
  let best = null;
  let bestD = Infinity;
  for (const s of surfaces) {
    const u = clampU(s, (feet.x - rect.left) / rect.width);
    const p = toScreen({ u, v: s.v }, rect);
    const d = Math.hypot(p.x - feet.x, p.y - feet.y);
    if (d < bestD) {
      bestD = d;
      best = { u, v: s.v };
    }
  }
  return best;
}

function sleepingGinger(ctx) {
  return (ctx?.others || []).find((o) => o && o.character === "ginger" && o.sleeping) || null;
}

/** Sleep target (top-left). Ginger: rug or counters only. Shadow: any surface, near a sleeping Ginger. */
export function pickSleepTarget(character, world, size, rng, ctx) {
  const rect = rectFor(world);
  const surfaces = visibleSurfaces(surfacesByIds(sleepSurfaceIds(character)), world, rect);
  let pt;
  const ginger = character === "shadow" ? sleepingGinger(ctx) : null;
  if (ginger) {
    const radius = CHARACTERS.shadow.stayNearGingerPx * pxScale(rect);
    pt = pointNear(surfaces, feetOf(ginger), radius, rect, rng);
  } else {
    pt = randomSurfacePoint(surfaces, rng);
  }
  return standAt(pt, rect, size);
}

/** Roam target (top-left): a sitting spot on a surface, the sill, or near the other cat. */
export function pickCafeRoamTarget(character, world, size, rng, ctx) {
  const rect = rectFor(world);
  const others = (ctx?.others || []).filter(Boolean);
  const ginger = character === "shadow" ? sleepingGinger(ctx) : null;
  const all = visibleSurfaces(SURFACES, world, rect);
  let pt;
  if (ginger) {
    const radius = CHARACTERS.shadow.stayNearGingerPx * pxScale(rect);
    pt = pointNear(all, feetOf(ginger), radius, rect, rng);
  } else {
    const r = rand(rng);
    if (r < 0.25) {
      pt = randomSurfacePoint(visibleSurfaces([getSurface("sill")], world, rect), rng);
    } else if (r < 0.55 && others.length > 0) {
      const other = others[Math.floor(rand(rng) * others.length)];
      pt = pointNear(all, feetOf(other), 150 * pxScale(rect), rect, rng);
    } else {
      pt = randomSurfacePoint(all, rng);
    }
  }
  return standAt(pt, rect, size);
}

/**
 * Plan for a behavior: where to walk first and how long to perform.
 * Cafe: "eat" targets the cat's own bowl, "sleep" a character-specific surface
 * spot, "roam" a purposeful surface spot, "watch" the sill. Edge zone: random
 * spots in the bottom band. Other behaviors are performed in place.
 * `ctx` = { character, others } (other cats, for proximity rules).
 */
export function planBehavior(behavior, world, size, rng, ctx = {}) {
  const { zone, viewport, bowl } = world;
  const character = ctx.character || "ginger";
  const durationMs = behaviorDuration(behavior, rng);
  const cafe = zone === "cafe";
  let target = null;
  if (behavior === "eat") {
    const rect = rectFor(world);
    const own = BOWLS[character];
    if (cafe && own && rect.width > 0) target = standAt({ u: own.u, v: Math.min(own.v + 0.03, 0.955) }, rect, size);
    else target = bowl ? { x: bowl.x, y: bowl.y } : null;
  } else if (behavior === "sleep") {
    target = cafe && rectFor(world).width > 0
      ? pickSleepTarget(character, world, size, rng, ctx)
      : pickSleepSpot(zone, viewport, size, rng);
  } else if (behavior === "roam") {
    target = cafe && rectFor(world).width > 0
      ? pickCafeRoamTarget(character, world, size, rng, ctx)
      : pickRoamTarget(zone, viewport, size, rng);
  } else if (behavior === "watch" && cafe && rectFor(world).width > 0) {
    target = standAt(
      { u: between(getSurface("sill").u0, getSurface("sill").u1, rng), v: getSurface("sill").v },
      rectFor(world),
      size
    );
  }
  const rect = rectFor(world);
  const targetArt =
    cafe && target && rect.width > 0 ? snapToSurface(artPointOfTopLeft(target, size, rect)) : null;
  return { behavior, target, targetArt, durationMs };
}

/** Create a cat with a given palette ("ginger" or "gray") placed in bounds. */
export function createCat(id, palette, world, rng) {
  const size = catSizeFor(world.viewport);
  const bounds = roamBounds(world.zone, world.viewport, size);
  const start = clampToBounds(
    {
      x: between(bounds.minX, bounds.maxX, rng),
      y: between(bounds.minY, bounds.maxY, rng),
    },
    size,
    bounds
  );
  const behavior = "roam";
  const character = characterForId(id);
  const plan = planBehavior(behavior, world, size, rng, { character, others: [] });
  const cat = {
    id,
    character,
    palette: PALETTES.includes(palette) ? palette : PALETTES[id % 2 === 0 ? 0 : 1],
    pos: start,
    facing: rand(rng) < 0.5 ? 1 : -1,
    behavior,
    phase: "walking",
    target: plan.target,
    targetArt: plan.targetArt,
    timeLeftMs: plan.durationMs,
    reaction: null,
    sleeping: false,
    size,
    art: null,
    surfaceId: null,
    jump: null,
  };
  return artRectFor(world) ? syncCatToWorld(cat, world, rng) : cat;
}

// ---------------------------------------------------------------------------
// Pointer helpers
//
// Pointer = { x, y, vx, vy, active, stillMs } plus an optional
//   click: { x, y, id }  a click/tap this frame (give each click a new id; a
//                        cat ignores a click id it already reacted to)
// Distances are measured between the pointer and the cat's center. Hover and
// touch-hold on a cat are detected from the pointer being inside its box.
// ---------------------------------------------------------------------------

function validPoint(p) {
  return !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
}

function centerOf(cat) {
  const half = (cat.size || 0) / 2;
  return { x: cat.pos.x + half, y: cat.pos.y + half };
}

function isOverCat(cat, pt) {
  const s = cat.size || 0;
  return (
    pt.x >= cat.pos.x &&
    pt.x <= cat.pos.x + s &&
    pt.y >= cat.pos.y &&
    pt.y <= cat.pos.y + s
  );
}

function pointerSpeed(pointer) {
  const s = Math.hypot(pointer?.vx || 0, pointer?.vy || 0);
  return Number.isFinite(s) ? s : 0;
}

// Start the next behavior: walk toward its target, then perform it.
function startNextBehavior(cat, world, rng) {
  const character = cat.character || characterForId(cat.id);
  const next = chooseBehavior(cat.behavior, character, world.zone, rng);
  const plan = planBehavior(next, world, cat.size, rng, {
    character,
    others: world.others || [],
  });
  return {
    ...cat,
    behavior: next,
    phase: "walking",
    target: plan.target,
    targetArt: plan.targetArt,
    timeLeftMs: plan.durationMs,
    sleeping: false,
  };
}


// ---------------------------------------------------------------------------
// Cafe movement in art space
//
// On the cafe page a cat stores `art` = {u, v} (fractions of Cafe.png, the
// feet point), `surfaceId` (the segment it stands on) and `jump` (an arc in
// progress, or null). `pos` stays the screen top-left of the cat box, derived
// from `art` (feet at bottom-center), so pointer code can keep using it.
// ---------------------------------------------------------------------------

const JUMP_MAX_GAP_U = 0.1; // widest horizontal gap (art fraction) a single jump may cross
const JUMP_MIN_MS = 400;
const JUMP_MAX_MS = 600;

/** The art rect to use on the cafe zone, or null off the cafe page / before the art is measured. */
export function artRectFor(world) {
  if (!world || world.zone !== "cafe") return null;
  const rect = rectFor(world);
  return rect && rect.width > 0 && rect.height > 0 ? rect : null;
}

function posFromArt(art, rect, size) {
  const f = toScreen(art, rect);
  return { x: f.x - size / 2, y: f.y - size };
}

/**
 * Screen box of a cat for rendering: top-left {x, y}, `size`, and the feet
 * point {feetX, feetY} (bottom-center of the box). On the cafe page it is
 * computed from the cat's art position, so it follows resizes exactly.
 */
export function catScreenBox(cat, world) {
  const size = cat.size || 0;
  const rect = artRectFor(world);
  if (rect && cat.art) {
    const f = toScreen(cat.art, rect);
    return { x: f.x - size / 2, y: f.y - size, size, feetX: f.x, feetY: f.y };
  }
  return {
    x: cat.pos.x,
    y: cat.pos.y,
    size,
    feetX: cat.pos.x + size / 2,
    feetY: cat.pos.y + size,
  };
}

function uGap(a, b) {
  return Math.max(0, a.u0 - b.u1, b.u0 - a.u1);
}

/** Surface ids to hop through (excluding `fromId`) to reach `toId`; [] if same; null if unreachable. */
export function routeSurfaces(fromId, toId) {
  if (fromId === toId) return [];
  const prev = new Map([[fromId, null]]);
  const queue = [fromId];
  while (queue.length > 0) {
    const id = queue.shift();
    if (id === toId) break;
    const cur = getSurface(id);
    for (const s of SURFACES) {
      if (prev.has(s.id) || uGap(cur, s) > JUMP_MAX_GAP_U) continue;
      prev.set(s.id, id);
      queue.push(s.id);
    }
  }
  if (!prev.has(toId)) return null;
  const path = [];
  for (let id = toId; id !== fromId; id = prev.get(id)) path.unshift(id);
  return path;
}

// Where to leave `cur` and where to land on `next` (nearest points/ends).
function hopPoints(cur, next, aimU) {
  const lo = Math.max(cur.u0, next.u0);
  const hi = Math.min(cur.u1, next.u1);
  if (lo <= hi) {
    const u = Math.min(hi, Math.max(lo, aimU));
    return { exitU: u, landU: u };
  }
  return cur.u1 < next.u0
    ? { exitU: cur.u1, landU: next.u0 }
    : { exitU: cur.u0, landU: next.u1 };
}

function startJump(from, toSurface, landU) {
  const toV = toSurface.v;
  const d = Math.hypot((landU - from.u) * ART_ASPECT, toV - from.v);
  return {
    fromU: from.u,
    fromV: from.v,
    toU: landU,
    toV,
    toId: toSurface.id,
    t: 0,
    dur: Math.min(JUMP_MAX_MS, Math.max(JUMP_MIN_MS, JUMP_MIN_MS + d * 400)),
    height: 0.04 + 0.2 * Math.abs(toV - from.v),
  };
}

// Art target of a cat: the stored one, or its screen target snapped to a surface.
function targetArtOf(cat, rect) {
  if (cat.targetArt && getSurface(cat.targetArt.surfaceId)) return cat.targetArt;
  if (!cat.target) return null;
  return snapToSurface(artPointOfTopLeft(cat.target, cat.size || 0, rect));
}

// Choose a fresh target for the cat's current behavior (after a zone switch).
function replan(cat, world, rng) {
  const behavior = cat.behavior === "eat" && world.zone !== "cafe" ? "roam" : cat.behavior;
  const plan = planBehavior(behavior, world, cat.size, rng, {
    character: cat.character || characterForId(cat.id),
    others: world.others || [],
  });
  return {
    ...cat,
    behavior,
    phase: "walking",
    target: plan.target,
    targetArt: plan.targetArt,
    sleeping: false,
  };
}

/**
 * Make a cat valid for the current world: size, position and zone. Cafe: the
 * art position is kept, so a resize leaves the cat on the same spot of the
 * art; a cat coming from another zone is placed on the floor. Edge: the cat
 * is clamped into the bottom band; a cat leaving the cafe drops its art state.
 * Pure.
 */
export function syncCatToWorld(cat, world, rng) {
  const rect = artRectFor(world);
  if (rect) {
    const size = catSizeForRect(rect);
    if (cat.art && getSurface(cat.surfaceId)) {
      return { ...cat, size, pos: posFromArt(cat.art, rect, size) };
    }
    const floor = getSurface("floor");
    const feetU = toArt({ x: cat.pos.x + (cat.size || 0) / 2, y: 0 }, rect).u;
    const art = { u: clampU(floor, Number.isFinite(feetU) ? feetU : 0.5), v: floor.v };
    const placed = {
      ...cat,
      size,
      art,
      surfaceId: floor.id,
      jump: null,
      pos: posFromArt(art, rect, size),
    };
    return replan(placed, world, rng);
  }
  const size = catSizeFor(world.viewport);
  const bounds = roamBounds(world.zone, world.viewport, size);
  const next = { ...cat, size, pos: clampToBounds(cat.pos, size, bounds) };
  if (!cat.art) return next;
  return replan({ ...next, art: null, surfaceId: null, jump: null, targetArt: null }, world, rng);
}

// Behavior hand-off when a cat reaches its target (or has none).
function arrive(cat, world, rng) {
  return cat.behavior === "roam"
    ? startNextBehavior(cat, world, rng)
    : { ...cat, phase: "performing", sleeping: cat.behavior === "sleep" };
}

function withArt(cat, art, surfaceId, jump, rect) {
  return { ...cat, art, surfaceId, jump, pos: posFromArt(art, rect, cat.size) };
}

// Continue a jump arc in progress. Returns the advanced cat.
function advanceJump(cat, dt, rect) {
  const jump = cat.jump;
  const t = jump.t + dt;
  if (t >= jump.dur) {
    return withArt(cat, { u: jump.toU, v: jump.toV }, jump.toId, null, rect);
  }
  const k = t / jump.dur;
  const art = {
    u: jump.fromU + (jump.toU - jump.fromU) * k,
    v: jump.fromV + (jump.toV - jump.fromV) * k - 4 * jump.height * k * (1 - k),
  };
  return withArt(cat, art, cat.surfaceId, { ...jump, t }, rect);
}

// Move along the surfaces toward an art target `{u, v, surfaceId}` at
// `speedPx` (screen px/s): walk, hop between surfaces, or finish a jump.
// Returns { cat, arrived }.
function stepArtToward(cat, target, speedPx, rect, dt) {
  if (cat.jump) return { cat: advanceJump(cat, dt, rect), arrived: false };
  const cur = getSurface(cat.surfaceId);
  const route = routeSurfaces(cur.id, target.surfaceId);
  if (route === null) {
    // Unreachable (should not happen): treat as arrived at the nearest spot.
    return {
      cat: withArt(cat, { u: target.u, v: target.v }, target.surfaceId, null, rect),
      arrived: true,
    };
  }
  const hopTo = route.length > 0 ? getSurface(route[0]) : null;
  const hop = hopTo ? hopPoints(cur, hopTo, route.length === 1 ? target.u : cat.art.u) : null;
  const aimU = clampU(cur, hop ? hop.exitU : target.u);
  const stepU = (speedPx * dt) / 1000 / rect.width;
  const du = aimU - cat.art.u;

  if (Math.abs(du) > stepU) {
    const u = cat.art.u + Math.sign(du) * stepU;
    return { cat: withArt(cat, { u, v: cur.v }, cur.id, null, rect), arrived: false };
  }
  const here = { u: aimU, v: cur.v };
  if (hop) {
    return {
      cat: withArt(cat, here, cur.id, startJump(here, hopTo, hop.landU), rect),
      arrived: false,
    };
  }
  return { cat: withArt(cat, here, cur.id, null, rect), arrived: true };
}

// One walking step toward the cat's behavior target.
function walkArt(cat, world, rect, dt, rng) {
  if (cat.jump) return advanceJump(cat, dt, rect);
  const target = targetArtOf(cat, rect);
  if (!target) return arrive(cat, world, rng);
  const speed = getCharacterWalkSpeed(cat) * pxScale(rect);
  const res = stepArtToward(cat, target, speed, rect, dt);
  return res.arrived ? arrive(res.cat, world, rng) : res.cat;
}

function getCharacterWalkSpeed(cat) {
  return (CHARACTERS[cat.character] || CHARACTERS[characterForId(cat.id)] || CHARACTERS.ginger).walkSpeed;
}

// ---------------------------------------------------------------------------
// Personality reactions (Requirement 10). The generic chase, pounce, flee,
// jump and turn reactions are gone.
//
// cat.reaction is null or one of:
//   Ginger  { kind: "startled", stage: "freeze" | "run", freezeMs, runMs }
//           { kind: "approach", moving, holdMs }
//           { kind: "pet", untilMs, purr, heart, belly }
//   Shadow  { kind: "guard", stage: "walk" | "hold", walkMs, holdMs, look }
//           { kind: "pet", untilMs, purr, heart: false }
// Cooldown and flag fields on the cat (ms remaining): startleCdMs,
// approachCdMs, blinkCdMs, blinkMs, petCdMs.
// ---------------------------------------------------------------------------

const TIMER_KEYS = ["startleCdMs", "approachCdMs", "blinkCdMs", "blinkMs", "petCdMs"];

function tickTimers(cat, dt) {
  let next = cat;
  for (const k of TIMER_KEYS) {
    if (cat[k] > 0) {
      if (next === cat) next = { ...cat };
      next[k] = Math.max(0, cat[k] - dt);
    }
  }
  return next;
}

function reactionContext(cat, world, pointer, dt, rng) {
  const rect = artRectFor(world);
  const have = validPoint(pointer) && !!pointer.active;
  const click =
    pointer && validPoint(pointer.click) && pointer.click.id !== cat.lastClickId
      ? pointer.click
      : null;
  const c = centerOf(cat);
  return {
    world,
    pointer,
    dt,
    rng,
    rect,
    scale: rect ? pxScale(rect) : 1,
    reduced: !!world.reducedMotion,
    bounds: roamBounds(world.zone, world.viewport, cat.size),
    have,
    speed: pointerSpeed(pointer),
    dist: have ? Math.hypot(pointer.x - c.x, pointer.y - c.y) : Infinity,
    over: have && isOverCat(cat, pointer),
    click,
    clickOver: !!click && isOverCat(cat, click),
  };
}

// Back to ordinary life: idle in place after a reaction (or a wake-up).
function settle(cat, rng) {
  return {
    ...cat,
    reaction: null,
    behavior: "idle",
    phase: "performing",
    target: null,
    targetArt: null,
    timeLeftMs: behaviorDuration("idle", rng),
    sleeping: false,
  };
}

// A reaction that does not move the cat still lets a jump in progress land.
function holdCat(cat, ctx) {
  if (cat.jump && ctx.rect && !ctx.reduced) return advanceJump(cat, ctx.dt, ctx.rect);
  return cat;
}

// Move the cat toward a screen point (feet point on the cafe page, box center
// elsewhere) at `speedPx` px/s. Returns { cat, arrived }. No-op when reduced.
function moveCatToward(cat, goal, speedPx, ctx) {
  if (ctx.reduced) return { cat, arrived: true };
  const { rect, dt } = ctx;
  if (rect && cat.art) {
    const target = snapToSurface(toArt(goal, rect));
    return stepArtToward(cat, target, speedPx, rect, dt);
  }
  const half = cat.size / 2;
  const dest = clampToBounds({ x: goal.x - half, y: goal.y - half }, cat.size, ctx.bounds);
  const dx = dest.x - cat.pos.x;
  const dy = dest.y - cat.pos.y;
  const d = Math.hypot(dx, dy);
  const step = (speedPx * dt) / 1000;
  if (d <= step) return { cat: { ...cat, pos: dest }, arrived: true };
  const pos = clampToBounds(
    { x: cat.pos.x + (dx / d) * step, y: cat.pos.y + (dy / d) * step },
    cat.size,
    ctx.bounds
  );
  return { cat: { ...cat, pos }, arrived: false };
}

// facing follows the sign of actual horizontal travel
function withFacing(before, after) {
  const moveX = after.pos.x - before.pos.x;
  return moveX !== 0 ? { ...after, facing: moveX > 0 ? 1 : -1 } : after;
}

function faceToward(cat, x) {
  const dx = x - centerOf(cat).x;
  return dx !== 0 ? { ...cat, facing: dx > 0 ? 1 : -1 } : cat;
}

function feetDistance(a, b) {
  const fa = feetOf(a);
  const fb = feetOf(b);
  return Math.hypot(fa.x - fb.x, fa.y - fb.y);
}

function otherOfCharacter(world, character) {
  return (world.others || []).find((o) => o && o.character === character) || null;
}

function wakeUp(cat, rng) {
  return cat.sleeping ? { ...settle(cat, rng), reaction: cat.reaction } : cat;
}

// ----- Ginger ---------------------------------------------------------------

function startStartle(cat, ctx) {
  const cfg = CHARACTERS.ginger.startle;
  const next = {
    ...cat,
    sleeping: false,
    startleCdMs: 0,
    lastClickId: ctx.click ? ctx.click.id : cat.lastClickId,
    reaction: {
      kind: "startled",
      stage: "freeze",
      freezeMs: between(cfg.freezeMs[0], cfg.freezeMs[1], ctx.rng),
      runMs: STARTLE_RUN_CAP_MS,
    },
  };
  return next;
}

function endStartle(cat, ctx) {
  return {
    ...settle(cat, ctx.rng),
    startleCdMs: between(STARTLE_COOLDOWN_MS[0], STARTLE_COOLDOWN_MS[1], ctx.rng),
  };
}

function advanceStartled(cat, ctx) {
  const r = cat.reaction;
  if (r.stage === "freeze") {
    const freezeMs = r.freezeMs - ctx.dt;
    const held = holdCat(cat, ctx);
    if (freezeMs > 0) return { ...held, reaction: { ...r, freezeMs } };
    if (ctx.reduced) return endStartle(held, ctx);
    return { ...held, reaction: { ...r, stage: "run", freezeMs: 0 } };
  }
  const shadow = otherOfCharacter(ctx.world, "shadow");
  const runMs = r.runMs - ctx.dt;
  const stopPx = STARTLE_RUN_STOP_PX * ctx.scale;
  if (!shadow || runMs <= 0 || (!cat.jump && feetDistance(cat, shadow) <= stopPx)) {
    return endStartle(cat, ctx);
  }
  const speed = CHARACTERS.ginger.runSpeed * ctx.scale;
  const goal = feetOf(shadow);
  const res = moveCatToward(cat, ctx.rect ? goal : centerOf(shadow), speed, ctx);
  const moved = withFacing(cat, res.cat);
  const close = !moved.jump && feetDistance(moved, shadow) <= stopPx;
  if (res.arrived || close) return endStartle(moved, ctx);
  return { ...moved, reaction: { ...r, runMs } };
}

function startApproach(cat) {
  return { ...cat, reaction: { kind: "approach", moving: true, holdMs: APPROACH_HOLD_MS } };
}

function endApproach(cat) {
  return { ...cat, reaction: null, approachCdMs: APPROACH_COOLDOWN_MS };
}

function advanceApproach(cat, ctx) {
  const r = cat.reaction;
  const cfg = CHARACTERS.ginger.approach;
  const stopPx = cfg.stopPx * ctx.scale;
  if (!ctx.have || ctx.dist > cfg.withinPx * ctx.scale * APPROACH_BACKOFF_FACTOR) {
    return endApproach(holdCat(cat, ctx));
  }
  if (ctx.dist <= stopPx || ctx.reduced) {
    const holdMs = r.holdMs - ctx.dt;
    const held = faceToward(holdCat(cat, ctx), ctx.pointer.x);
    if (holdMs <= 0) return endApproach(held);
    return { ...held, reaction: { ...r, moving: false, holdMs } };
  }
  const speed = CHARACTERS.ginger.walkSpeed * ctx.scale;
  const goal = ctx.rect ? { x: ctx.pointer.x, y: feetOf(cat).y } : ctx.pointer;
  const res = moveCatToward(cat, goal, speed, ctx);
  const moved = withFacing(cat, res.cat);
  const reaction = { ...r, moving: !res.arrived };
  return { ...moved, reaction };
}

function gingerPet(cat, ctx) {
  const r = cat.reaction;
  const base = wakeUp(cat, ctx.rng);
  const held = holdCat(base, ctx);
  const lastClickId = ctx.clickOver ? ctx.click.id : cat.lastClickId;
  const lingerMs = ctx.clickOver ? TAP_PET_MS : PET_MS;
  const pet =
    r && r.kind === "pet"
      ? { ...r, untilMs: Math.max(r.untilMs, lingerMs) }
      : {
          kind: "pet",
          untilMs: lingerMs,
          purr: true,
          heart: true,
          belly: rand(ctx.rng) < BELLY_UP_CHANCE,
        };
  return { ...held, lastClickId, reaction: pet };
}

function gingerReaction(cat, ctx) {
  const cfg = CHARACTERS.ginger;
  const r = cat.reaction;
  if (r && r.kind === "startled") return advanceStartled(cat, ctx);

  // Petting while calm: hover or hold on her, or a tap on her.
  if (ctx.over || ctx.clickOver) return gingerPet(cat, ctx);

  const approaching = !!r && r.kind === "approach";
  const sudden = ctx.have && ctx.speed > SUDDEN_MOVE_PX_PER_S * ctx.scale;
  if (!(cat.startleCdMs > 0)) {
    const s = cfg.startle;
    const nearTrigger =
      ctx.have && ctx.dist <= s.nearPx * ctx.scale && !(approaching && !sudden);
    const fastTrigger =
      ctx.have && ctx.speed > s.fastPxPerS * ctx.scale && ctx.dist <= s.fastNearPx * ctx.scale;
    const suddenApproach = approaching && sudden;
    let clickTrigger = false;
    if (ctx.click) {
      const c = centerOf(cat);
      clickTrigger =
        Math.hypot(ctx.click.x - c.x, ctx.click.y - c.y) <= s.clickPx * ctx.scale;
    }
    if (nearTrigger || fastTrigger || suddenApproach || clickTrigger) {
      return startStartle(cat, ctx);
    }
  }

  if (r && r.kind === "pet") {
    const untilMs = r.untilMs - ctx.dt;
    const held = holdCat(cat, ctx);
    return untilMs > 0 ? { ...held, reaction: { ...r, untilMs } } : { ...held, reaction: null };
  }
  if (approaching) return advanceApproach(cat, ctx);

  const a = cfg.approach;
  if (
    ctx.have &&
    !ctx.reduced &&
    !cat.sleeping &&
    !(cat.approachCdMs > 0) &&
    (ctx.pointer.stillMs || 0) > a.stillMs &&
    ctx.dist <= a.withinPx * ctx.scale &&
    ctx.dist > a.stopPx * ctx.scale
  ) {
    return advanceApproach(startApproach(cat), ctx);
  }
  return null;
}

// ----- Shadow ---------------------------------------------------------------

/** Put Shadow into a guard reaction between Ginger and the pointer. Pure. */
export function startGuard(shadow, look, rng) {
  const cfg = CHARACTERS.shadow.guard;
  return {
    ...shadow,
    sleeping: false,
    behavior: "idle",
    phase: "performing",
    target: null,
    targetArt: null,
    timeLeftMs: 0,
    blinkMs: 0,
    reaction: {
      kind: "guard",
      stage: "walk",
      walkMs: GUARD_WALK_CAP_MS,
      holdMs: between(cfg.holdMs[0], cfg.holdMs[1], rng),
      look: { x: look.x, y: look.y },
    },
  };
}

function guardSpot(cat, ginger, look, ctx) {
  const gf = feetOf(ginger);
  const mid = { x: (gf.x + look.x) / 2, y: (gf.y + look.y) / 2 };
  if (!ctx.rect) return { x: mid.x, y: mid.y };
  const s = snapToSurface(toArt(mid, ctx.rect));
  return toScreen(s, ctx.rect);
}

function advanceGuard(cat, ctx) {
  const r = cat.reaction;
  const ginger = otherOfCharacter(ctx.world, "ginger");
  const look = ctx.have ? { x: ctx.pointer.x, y: ctx.pointer.y } : r.look;
  const base = faceToward(cat, look.x);
  if (r.stage === "walk") {
    const walkMs = r.walkMs - ctx.dt;
    if (!ginger || ctx.reduced || walkMs <= 0) {
      return { ...holdCat(base, ctx), reaction: { ...r, stage: "hold", look } };
    }
    const spot = guardSpot(cat, ginger, look, ctx);
    const speed = CHARACTERS.shadow.runSpeed * ctx.scale;
    const res = moveCatToward(cat, spot, speed, ctx);
    const moved = withFacing(cat, res.cat);
    if (res.arrived && !moved.jump) {
      return { ...faceToward(moved, look.x), reaction: { ...r, stage: "hold", walkMs, look } };
    }
    return { ...moved, reaction: { ...r, walkMs, look } };
  }
  const holdMs = r.holdMs - ctx.dt;
  const held = holdCat(base, ctx);
  if (holdMs <= 0) return settle(held, ctx.rng);
  return { ...held, reaction: { ...r, holdMs, look } };
}

function shadowReaction(cat, ctx) {
  const r = cat.reaction;
  if (r && r.kind === "guard") return advanceGuard(cat, ctx);

  if (r && r.kind === "pet") {
    const untilMs = r.untilMs - ctx.dt;
    const held = holdCat(cat, ctx);
    if (untilMs > 0) return { ...held, reaction: { ...r, untilMs } };
    return { ...held, reaction: null, petCdMs: SHADOW_PET_COOLDOWN_MS };
  }
  // Petting or a tap: a slow blink and a brief purr, never a jump.
  if (ctx.clickOver || (ctx.over && !(cat.petCdMs > 0))) {
    const base = holdCat(wakeUp(cat, ctx.rng), ctx);
    return {
      ...base,
      lastClickId: ctx.clickOver ? ctx.click.id : cat.lastClickId,
      blinkMs: SHADOW_BLINK_MS,
      blinkCdMs: SHADOW_BLINK_EVERY_MS,
      reaction: { kind: "pet", untilMs: SHADOW_PET_MS, purr: true, heart: false },
    };
  }
  return null;
}

// A slow blink (or ear flick) when the pointer is near, at most every 4 s.
function maybeBlink(cat, ctx) {
  if (cat.character !== "shadow" || cat.sleeping || !ctx.have) return cat;
  if (cat.blinkCdMs > 0 || ctx.dist > SHADOW_BLINK_NEAR_PX * ctx.scale) return cat;
  return { ...cat, blinkMs: SHADOW_BLINK_MS, blinkCdMs: SHADOW_BLINK_EVERY_MS };
}

/**
 * Pointer reaction step. Returns the cat after one reaction step (it takes
 * over this frame), or null to let the ordinary behavior run.
 */
function reactionStep(cat, ctx) {
  return cat.character === "shadow" ? shadowReaction(cat, ctx) : gingerReaction(cat, ctx);
}

/**
 * Advance one cat by `dtMs`. Pure: returns a new cat and never mutates the
 * input or any other cat. Cross-cat coupling (Shadow guarding when Ginger
 * startles) lives in `stepCats`; here Ginger's run needs `world.others`.
 *  - cafe page (world.zone "cafe" and a measured world.artRect): the cat lives
 *    in art space. It walks along its surface at its character's walkSpeed
 *    (scaled by rect height), crosses to another surface with a 400-600 ms
 *    jump arc from the nearest segment end (via the floor when needed), and
 *    stands with its feet on the surface. Size is catSizeForRect(rect).
 *  - other pages: screen px movement inside the bottom band, as before.
 *  - walking: on arrival "roam" ends and the next behavior is chosen, other
 *    behaviors start performing. performing: count down `timeLeftMs`.
 *  - facing follows the sign of the actual horizontal travel.
 *  - with `world.reducedMotion` the position never changes.
 *  - Ginger startles, approaches cautiously and is petted; Shadow blinks and
 *    tolerates petting (see the reaction notes above).
 */
export function stepCat(cat, world, pointer, dtMs, rng) {
  const dt = Number.isFinite(dtMs) && dtMs > 0 ? dtMs : 0;

  if (world.reducedMotion) {
    // No movement; startle, guard, blink, purr and heart show as static flags.
    const rect = artRectFor(world);
    const size = rect ? catSizeForRect(rect) : catSizeFor(world.viewport);
    const still = tickTimers({ ...cat, size, pos: { ...cat.pos } }, dt);
    const ctx = reactionContext(still, world, pointer, dt, rng);
    const r = reactionStep(still, ctx);
    const out = r || maybeBlink(still, ctx);
    return { ...out, pos: { ...cat.pos } };
  }

  let next = tickTimers(syncCatToWorld(cat, world, rng), dt);
  const rect = artRectFor(world);
  const size = next.size;
  const basePos = next.pos;
  const bounds = roamBounds(world.zone, world.viewport, size);

  const ctx = reactionContext(next, world, pointer, dt, rng);
  const reacted = reactionStep(next, ctx);
  if (reacted) return reacted;
  next = maybeBlink(next, ctx);

  if (next.phase === "walking") {
    if (rect && next.art) {
      next = walkArt(next, world, rect, dt, rng);
    } else {
      const target = next.target ? clampToBounds(next.target, size, bounds) : null;
      if (!target) {
        // Nothing to walk to: roam picks something new, others perform in place.
        next = arrive(next, world, rng);
      } else {
        const dx = target.x - basePos.x;
        const dy = target.y - basePos.y;
        const dist = Math.hypot(dx, dy);
        const step = (WALK_SPEED_PX_PER_S * dt) / 1000;
        if (dist <= step) {
          next = arrive({ ...next, pos: { ...target } }, world, rng);
        } else {
          next = {
            ...next,
            pos: clampToBounds(
              { x: basePos.x + (dx / dist) * step, y: basePos.y + (dy / dist) * step },
              size,
              bounds
            ),
          };
        }
      }
    }
  } else {
    const timeLeftMs = next.timeLeftMs - dt;
    next =
      timeLeftMs <= 0
        ? startNextBehavior(next, world, rng)
        : { ...next, timeLeftMs };
  }

  const moveX = next.pos.x - basePos.x;
  if (moveX !== 0) next.facing = moveX > 0 ? 1 : -1;
  return next;
}

/**
 * Advance both cats by `dtMs`. Pure. Each cat is stepped with the other in
 * `world.others`, then cross-cat events are applied: when Ginger becomes
 * startled this step, Shadow wakes (if asleep), stops what it was doing and
 * guards between Ginger and the pointer.
 */
export function stepCats(cats, world, pointer, dtMs, rng) {
  const stepped = cats.map((cat) =>
    stepCat(cat, { ...world, others: cats.filter((o) => o.id !== cat.id) }, pointer, dtMs, rng)
  );
  const before = cats.find((c) => c.character === "ginger");
  const gingerNow = stepped.find((c) => c.character === "ginger");
  const startled =
    !!before &&
    !!gingerNow &&
    gingerNow.reaction?.kind === "startled" &&
    before.reaction?.kind !== "startled";
  if (!startled) return stepped;
  return stepped.map((c) => {
    if (c.character !== "shadow" || c.reaction?.kind === "guard") return c;
    const look = validPoint(pointer) && pointer.active
      ? pointer
      : validPoint(pointer?.click)
        ? pointer.click
        : centerOf(gingerNow);
    return startGuard(c, look, rng);
  });
}
