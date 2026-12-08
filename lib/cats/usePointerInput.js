"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";

// Max movement (px) between pointerdown and pointerup for it to count as a click/tap.
const CLICK_SLOP_PX = 10;
// How long a click stays on the snapshot before it is cleared.
const CLICK_TTL_MS = 500;
// Movement below this (px) between samples counts as "still".
const STILL_EPSILON_PX = 2;

function validCoords(e) {
  return !!e && Number.isFinite(e.clientX) && Number.isFinite(e.clientY);
}

export function createPointerState() {
  return {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    active: false,
    stillMs: 0,
    click: null,
  };
}

/**
 * Tracks the pointer (mouse or touch) via window Pointer Events, in a ref.
 * Nothing here causes React re-renders.
 *
 * Returns:
 *  - pointerRef: ref to { x, y, vx, vy, active, stillMs, click? } for the sim loop.
 *    click is { x, y, id } with an incrementing id.
 *  - tick(dtMs): call once per sim frame. Accumulates stillMs and expires clicks.
 *  - onCatPointer(catId, kind): kind is "hover" | "hold" | "tap". Hit boxes call it.
 *  - catPointerRef: ref to { hoverCatId, holdCatId, lastTap: { catId, id } | null }.
 */
export default function usePointerInput() {
  const pointerRef = useRef(createPointerState());
  const catPointerRef = useRef({ hoverCatId: null, holdCatId: null, lastTap: null });
  const internal = useRef({
    lastT: 0,
    clickId: 0,
    clickAgeMs: 0,
    down: null, // { id, x, y, type }
    tapId: 0,
  });

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const p = pointerRef.current;
    const s = internal.current;
    const now = () =>
      typeof performance !== "undefined" ? performance.now() : Date.now();

    const sample = (e) => {
      const t = now();
      const dt = s.lastT ? t - s.lastT : 0;
      if (dt > 0 && p.active) {
        const dx = e.clientX - p.x;
        const dy = e.clientY - p.y;
        p.vx = (dx / dt) * 1000;
        p.vy = (dy / dt) * 1000;
        if (Math.hypot(dx, dy) > STILL_EPSILON_PX) p.stillMs = 0;
      } else {
        p.vx = 0;
        p.vy = 0;
        p.stillMs = 0;
      }
      p.x = e.clientX;
      p.y = e.clientY;
      p.active = true;
      s.lastT = t;
    };

    const onMove = (e) => {
      if (!validCoords(e)) return;
      sample(e);
    };

    const onDown = (e) => {
      if (!validCoords(e)) return;
      sample(e);
      s.down = { id: e.pointerId, x: e.clientX, y: e.clientY };
    };

    const onUp = (e) => {
      if (!validCoords(e)) {
        if (e && e.pointerType === "touch") p.active = false;
        return;
      }
      sample(e);
      const d = s.down;
      s.down = null;
      if (d && d.id === e.pointerId) {
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) <= CLICK_SLOP_PX) {
          s.clickId += 1;
          s.clickAgeMs = 0;
          p.click = { x: e.clientX, y: e.clientY, id: s.clickId };
        }
      }
      if (e.pointerType === "touch") endTouch();
    };

    const onCancel = (e) => {
      s.down = null;
      if (!e || e.pointerType === "touch") endTouch();
    };

    function endTouch() {
      p.active = false;
      p.vx = 0;
      p.vy = 0;
      p.stillMs = 0;
      s.lastT = 0;
      catPointerRef.current.hoverCatId = null;
      catPointerRef.current.holdCatId = null;
    }

    const opts = { passive: true };
    window.addEventListener("pointermove", onMove, opts);
    window.addEventListener("pointerdown", onDown, opts);
    window.addEventListener("pointerup", onUp, opts);
    window.addEventListener("pointercancel", onCancel, opts);
    return () => {
      window.removeEventListener("pointermove", onMove, opts);
      window.removeEventListener("pointerdown", onDown, opts);
      window.removeEventListener("pointerup", onUp, opts);
      window.removeEventListener("pointercancel", onCancel, opts);
    };
  }, []);

  const tick = useCallback((dtMs) => {
    const p = pointerRef.current;
    const s = internal.current;
    const dt = Number.isFinite(dtMs) && dtMs > 0 ? dtMs : 0;
    if (p.active) p.stillMs += dt;
    if (p.click) {
      s.clickAgeMs += dt;
      if (s.clickAgeMs > CLICK_TTL_MS) p.click = null;
    }
  }, []);

  const onCatPointer = useCallback((catId, kind) => {
    const c = catPointerRef.current;
    if (kind === "hover") {
      c.hoverCatId = catId;
    } else if (kind === "hold") {
      c.holdCatId = catId;
      c.hoverCatId = catId;
    } else if (kind === "tap") {
      internal.current.tapId += 1;
      c.lastTap = { catId, id: internal.current.tapId };
      c.holdCatId = null;
    } else if (kind === "leave") {
      if (c.hoverCatId === catId) c.hoverCatId = null;
      if (c.holdCatId === catId) c.holdCatId = null;
    }
  }, []);

  return useMemo(
    () => ({ pointerRef, catPointerRef, tick, onCatPointer }),
    [tick, onCatPointer]
  );
}
