"use client";

/**
 * useCatSimulation: owns the single requestAnimationFrame loop for the two cats.
 *
 * Usage (CatLayer):
 *   const sim = useCatSimulation({ zone, isMobile });
 *   <div ref={sim.catRefs[0]} ...><GingerSprite {...sim.views[0]} /></div>
 *   <div ref={sim.catRefs[1]} ...><ShadowSprite {...sim.views[1]} /></div>
 *   hit box handlers call sim.onCatPointer(catId, "hover" | "hold" | "tap" | "leave")
 *
 * Options (all optional, read through a ref so changing them never restarts the loop
 * or recreates the cats):
 *   zone    "cafe" | "edge"   (default "edge")
 *   isMobile boolean          (informational; cat size comes from the viewport width)
 *   bowl    {x, y} | null     Food_Bowl position (top-left a cat walks to when eating)
 *   spots   [{x, y}, ...]     cushion sleep spots; a cat that starts sleeping walks to one
 *
 * Returns:
 *   catRefs   [ref, ref]   attach to each cat's wrapper element. Each frame the loop writes
 *                          style.transform = translate3d(x, y, 0), style.width/height, and
 *                          data-pose / data-facing / data-meow / data-heart directly on
 *                          the node. There is no React re-render per frame.
 *   views     [view, view] { pose, facing, palette, size, meow, heart } for the sprites. This
 *                          React state changes only when a cat's pose, facing, meow or
 *                          heart changes (or its size), never for plain movement.
 *   getPose(i)             current view of cat i, read from the live simulation.
 *   onCatPointer(catId, kind)  pass-through to usePointerInput.
 *
 * Cafe zone: cats live in art space (see simulation.js). The hook supplies
 * world.artRect (desktop: object-contain in the viewport; mobile: the live
 * <img src="/Cafe.png"> box, re-read on resize, scroll and load) and each frame
 * writes the transform from catScreenBox, so the wrapper's bottom-center is the
 * cat's feet. `bowl` and `spots` only matter off the art (legacy screen mode).
 *
 * Behavior: pauses while the tab is hidden; dt is capped at 50 ms; with
 * prefers-reduced-motion cats never move and show static poses (pet, meow and wake
 * flags still show); both cats are clamped on resize; cats are created once and
 * survive zone changes and the 768 px breakpoint; the frame, listeners and the
 * media-query subscription are cleaned up on unmount.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import usePointerInput from "./usePointerInput";
import {
  createCat,
  stepCats,
  planBehavior,
  syncCatToWorld,
  catScreenBox,
  PALETTES,
} from "./simulation";
import { artRect } from "./cafeArt";

const MAX_DT_MS = 50;
const CAT_COUNT = 2;

function readViewport() {
  if (typeof window === "undefined") return { w: 0, h: 0 };
  return { w: window.innerWidth, h: window.innerHeight };
}

const EMPTY_RECT = { left: 0, top: 0, width: 0, height: 0 };

/**
 * Displayed Cafe.png rectangle in viewport px. Desktop: object-contain inside
 * the viewport. Mobile: the live <img> box (it scrolls horizontally, so its
 * left changes). Zero-size until the image exists; never null.
 */
export function measureArtRect(zone, isMobile) {
  if (typeof window === "undefined" || zone !== "cafe") return EMPTY_RECT;
  if (isMobile) {
    const img = document.querySelector('img[src="/Cafe.png"]');
    if (!img) return EMPTY_RECT;
    const r = artRect({ width: 0, height: 0 }, img);
    return r.width > 0 ? r : EMPTY_RECT;
  }
  return artRect({ width: window.innerWidth, height: window.innerHeight });
}

function buildWorld(opts, reducedMotion, rect, others) {
  return {
    zone: opts.zone === "cafe" ? "cafe" : "edge",
    viewport: readViewport(),
    artRect: rect,
    bowl: opts.bowl || null,
    isMobile: !!opts.isMobile,
    reducedMotion,
    others: others || [],
  };
}

function readReducedMotion() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  try {
    return !!window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/**
 * Derive the visual state a sprite needs from simulation state. Pose names
 * match GingerSprite (walk, run, sit, watch, curl, eat, groom, stretch,
 * startled, bellyUp) and ShadowSprite (walk, sit, loaf, sprawl, eat, groom,
 * stretch, guard, blink). Under reduced motion nothing walks: moving poses
 * become static ones.
 */
export function viewFor(cat, reducedMotion) {
  const shadow = cat.character === "shadow";
  const r = cat.reaction;
  const performing = cat.phase === "performing";
  let pose = "sit";
  if (cat.sleeping) pose = shadow ? "sprawl" : "curl";
  else if (r && r.kind === "startled") {
    pose = r.stage === "run" && !reducedMotion ? "run" : "startled";
  } else if (r && r.kind === "guard") {
    pose = r.stage === "walk" && !reducedMotion ? "walk" : "guard";
  } else if (r && r.kind === "pet") {
    pose = !shadow && r.belly ? "bellyUp" : shadow && cat.blinkMs > 0 ? "blink" : "sit";
  } else if (r && r.kind === "approach") {
    pose = r.moving && !reducedMotion ? "walk" : "watch";
  } else if (performing && cat.behavior === "eat") pose = "eat";
  else if (performing && cat.behavior === "groom") pose = "groom";
  else if (performing && cat.behavior === "stretch") pose = "stretch";
  else if (performing && cat.behavior === "watch") pose = shadow ? "sit" : "watch";
  else if (!performing && !reducedMotion && (cat.target || cat.jump)) pose = "walk";
  else if (shadow && cat.blinkMs > 0) pose = "blink";
  const meow = (performing && cat.behavior === "meow") || !!(r && r.meow);
  return {
    pose,
    facing: cat.facing === -1 ? -1 : 1,
    palette: cat.palette,
    size: Math.round(cat.size),
    meow,
    heart: !!(r && r.heart),
    purr: !!(r && r.purr),
  };
}

function sameView(a, b) {
  return (
    a.pose === b.pose &&
    a.facing === b.facing &&
    a.palette === b.palette &&
    a.size === b.size &&
    a.meow === b.meow &&
    a.heart === b.heart &&
    a.purr === b.purr
  );
}

// The node is the cat's box: its bottom-center sits on the cat's feet point.
function writeNode(node, box, view) {
  if (!node) return;
  const s = node.style;
  s.transform = `translate3d(${box.x.toFixed(1)}px, ${box.y.toFixed(1)}px, 0)`;
  s.zIndex = String(Math.round(box.feetY ?? box.y + box.size));
  s.width = `${view.size}px`;
  s.height = `${view.size}px`;
  const d = node.dataset;
  d.pose = view.pose;
  d.facing = String(view.facing);
  d.meow = view.meow ? "true" : "false";
  d.heart = view.heart ? "true" : "false";
  d.purr = view.purr ? "true" : "false";
}

const IDLE_VIEWS = [
  { pose: "idle", facing: 1, palette: PALETTES[0], size: 0, meow: false, heart: false, purr: false },
  { pose: "idle", facing: 1, palette: PALETTES[1], size: 0, meow: false, heart: false, purr: false },
];

export default function useCatSimulation({
  zone = "edge",
  isMobile = false,
  bowl = null,
  spots = null,
} = {}) {
  const { pointerRef, catPointerRef, tick, onCatPointer } = usePointerInput();

  const [catRefs] = useState(() =>
    Array.from({ length: CAT_COUNT }, () => ({ current: null }))
  );

  // Latest options, read by the loop without re-subscribing. Declared before the
  // loop effect so it is up to date when the loop starts.
  const optsRef = useRef({ zone, isMobile, bowl, spots });
  useEffect(() => {
    optsRef.current = { zone, isMobile, bowl, spots };
  }, [zone, isMobile, bowl, spots]);

  const catsRef = useRef(null); // live simulation state, created once
  const viewsRef = useRef(IDLE_VIEWS);
  const [views, setViews] = useState(IDLE_VIEWS);

  const getPose = useCallback((i) => viewsRef.current[i] || IDLE_VIEWS[0], []);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    let raf = 0;
    let lastT = 0;
    let reducedMotion = readReducedMotion();
    let lastTapId = 0;
    let disposed = false;
    let rect = measureArtRect(optsRef.current.zone, optsRef.current.isMobile);

    const remeasure = () => {
      rect = measureArtRect(optsRef.current.zone, optsRef.current.isMobile);
    };
    const makeWorld = () => buildWorld(optsRef.current, reducedMotion, rect);

    // Create the cats once. They are never recreated afterwards.
    if (!catsRef.current) {
      const w = makeWorld();
      catsRef.current = Array.from({ length: CAT_COUNT }, (_, i) =>
        createCat(i, PALETTES[i % PALETTES.length], w, Math.random)
      );
    }

    const publish = (force) => {
      const cats = catsRef.current;
      const world = makeWorld();
      const nextViews = cats.map((c) => viewFor(c, reducedMotion));
      let changed = !!force;
      for (let i = 0; i < CAT_COUNT; i += 1) {
        writeNode(catRefs[i].current, catScreenBox(cats[i], world), nextViews[i]);
        if (!sameView(nextViews[i], viewsRef.current[i])) changed = true;
      }
      if (changed) {
        viewsRef.current = nextViews;
        setViews(nextViews);
      }
    };

    // Keep cats valid for the current world (resize, zone change, breakpoint).
    const clampAll = () => {
      remeasure();
      const w = makeWorld();
      catsRef.current = catsRef.current.map((c) => {
        let next = syncCatToWorld(c, { ...w, others: catsRef.current.filter((o) => o.id !== c.id) }, Math.random);
        // "eat" needs the bowl, which only exists in the cafe zone.
        if (w.zone !== "cafe" && next.behavior === "eat") {
          next = { ...next, behavior: "roam", phase: "walking", target: null, timeLeftMs: 0 };
        }
        return next;
      });
    };

    const frame = (t) => {
      raf = 0;
      if (disposed) return;
      const dt = Math.min(lastT ? Math.max(t - lastT, 0) : 0, MAX_DT_MS);
      lastT = t;

      tick(dt);
      // Re-read the art rect each frame on the cafe page: the mobile <img> may
      // not exist yet, may have changed, or may have scrolled.
      if (optsRef.current.zone === "cafe") remeasure();
      const world = makeWorld();
      const p = pointerRef.current;
      const cp = catPointerRef.current;
      let cats = catsRef.current;

      const pointer = {
        x: p.x,
        y: p.y,
        vx: p.vx,
        vy: p.vy,
        active: p.active,
        stillMs: p.stillMs,
        click: p.click,
      };

      // A tap reported by a cat hit box counts as a click on that cat.
      if (cp.lastTap && cp.lastTap.id !== lastTapId) {
        lastTapId = cp.lastTap.id;
        const tapped = cats.find((c) => c.id === cp.lastTap.catId);
        if (tapped && !pointer.click) {
          const half = tapped.size / 2;
          pointer.click = {
            x: tapped.pos.x + half,
            y: tapped.pos.y + half,
            id: `tap-${cp.lastTap.id}`,
          };
        }
      }

      cats = stepCats(cats, world, pointer, dt, Math.random);
      catsRef.current = cats;

      publish(false);
      raf = window.requestAnimationFrame(frame);
    };

    const start = () => {
      if (raf || disposed) return;
      lastT = 0;
      raf = window.requestAnimationFrame(frame);
    };
    const stop = () => {
      if (raf) window.cancelAnimationFrame(raf);
      raf = 0;
    };

    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    const onResize = () => {
      clampAll();
      publish(false);
    };

    let mql = null;
    const onMotionChange = (e) => {
      reducedMotion = !!(e && typeof e.matches === "boolean" ? e.matches : readReducedMotion());
      publish(true);
    };
    if (typeof window.matchMedia === "function") {
      try {
        mql = window.matchMedia("(prefers-reduced-motion: reduce)");
        if (mql.addEventListener) mql.addEventListener("change", onMotionChange);
        else if (mql.addListener) mql.addListener(onMotionChange);
      } catch {
        mql = null;
      }
    }

    clampAll();
    publish(true);
    // The mobile cafe scrolls horizontally: re-read the image rect on scroll
    // (scroll does not bubble, so listen in the capture phase) and on load.
    const onScrollOrLoad = () => {
      remeasure();
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScrollOrLoad, true);
    document.addEventListener("load", onScrollOrLoad, true);
    document.addEventListener("visibilitychange", onVisibility);
    if (!document.hidden) start();

    return () => {
      disposed = true;
      stop();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScrollOrLoad, true);
      document.removeEventListener("load", onScrollOrLoad, true);
      document.removeEventListener("visibilitychange", onVisibility);
      if (mql) {
        if (mql.removeEventListener) mql.removeEventListener("change", onMotionChange);
        else if (mql.removeListener) mql.removeListener(onMotionChange);
      }
    };
    // pointerRef, catPointerRef and tick are stable; options are read via optsRef.
  }, [pointerRef, catPointerRef, tick, catRefs]);

  // Zone change: re-validate cats now (cafe: place on the floor; edge: drop art state).
  useEffect(() => {
    if (!catsRef.current || typeof window === "undefined") return;
    const opts = { zone, isMobile, bowl: null };
    const world = buildWorld(opts, readReducedMotion(), measureArtRect(zone, isMobile));
    catsRef.current = catsRef.current.map((c) => {
      let next = syncCatToWorld(c, { ...world, others: catsRef.current.filter((o) => o.id !== c.id) }, Math.random);
      if (world.zone !== "cafe" && next.behavior === "eat") {
        const plan = planBehavior("roam", world, next.size, Math.random);
        next = { ...next, behavior: "roam", phase: "walking", target: plan.target, timeLeftMs: 0 };
      }
      return next;
    });
  }, [zone, isMobile]);

  return useMemo(
    () => ({ catRefs, views, getPose, onCatPointer }),
    [catRefs, views, getPose, onCatPointer]
  );
}
