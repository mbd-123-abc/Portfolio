"use client";

import { useEffect, useRef, useState } from "react";

const EDGE = 4;
const STORAGE_PREFIX = "scrollHintSeen:";
const INTERACTION_EVENTS = ["touchstart", "wheel", "pointerdown", "keydown"];

function storageKey(hintKey, side) {
  return `${STORAGE_PREFIX}${hintKey}:${side}`;
}

function Chevron({ direction, size, color, shadow }) {
  const rotate = { left: 0, right: 180, up: 90, down: 270 }[direction];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ display: "block", transform: `rotate(${rotate}deg)`, filter: shadow }}
    >
      <path d="M15 4 L7 12 L15 20" />
    </svg>
  );
}

function Arrow({ direction, visible, small, color, backdrop, shadow }) {
  const box = small ? 34 : 44;
  const pos = {
    left: { left: 6, top: "50%", marginTop: -box / 2 },
    right: { right: 6, top: "50%", marginTop: -box / 2 },
    up: { top: 8, left: "50%", marginLeft: -box / 2 },
    down: { bottom: 12, left: "50%", marginLeft: -box / 2 },
  }[direction];
  return (
    <div
      className="scroll-hint"
      data-direction={direction}
      data-visible={visible ? "true" : "false"}
      style={{
        position: "absolute",
        width: box,
        height: box,
        borderRadius: "50%",
        background: backdrop,
        opacity: visible ? (small ? 0.7 : 1) : 0,
        transition: "opacity 0.3s ease",
        pointerEvents: "none",
        ...pos,
      }}
    >
      <div
        className={`scroll-hint-nudge-${direction}`}
        style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}
      >
        <Chevron direction={direction} size={small ? 22 : 28} color={color} shadow={shadow} />
      </div>
    </div>
  );
}

export default function ScrollHint({
  hintKey,
  sides,
  targetRef,
  axis = "x",
  color = "rgba(255,255,255,0.95)",
  backdrop = "rgba(40,25,15,0.35)",
  shadow = "drop-shadow(0 1px 2px rgba(0,0,0,0.6))",
  placement = "fixed",
  insetTop = 0,
}) {
  const [more, setMore] = useState({ before: false, after: false });
  const [seen, setSeen] = useState({});
  const [first, last] = axis === "y" ? ["up", "down"] : ["left", "right"];
  const sidesKey = sides ? sides.join(",") : "";
  const interacted = useRef(false);
  const prev = useRef({ before: false, after: false });

  // Read the retired sides after mount so the server and first render match.
  useEffect(() => {
    try {
      const stored = {};
      for (const side of [first, last]) {
        if (window.localStorage.getItem(storageKey(hintKey, side)) === "1") stored[side] = true;
      }
      // eslint-disable-next-line react-hooks/set-state-in-effect -- storage can only be read after mount
      if (Object.keys(stored).length) setSeen((s) => ({ ...s, ...stored }));
    } catch {
      // Storage unavailable: nothing was retired earlier.
    }
  }, [hintKey, first, last]);

  useEffect(() => {
    const el = targetRef?.current;
    if (!el) return undefined;
    interacted.current = false;
    const retire = (side) => {
      setSeen((s) => (s[side] ? s : { ...s, [side]: true }));
      try {
        window.localStorage.setItem(storageKey(hintKey, side), "1");
      } catch {
        // Storage unavailable: the arrow stays hidden for this session only.
      }
    };
    const markInteracted = () => {
      interacted.current = true;
    };
    const update = (event) => {
      let next;
      if (axis === "y") {
        next = {
          before: el.scrollTop > EDGE,
          after: el.scrollTop + el.clientHeight < el.scrollHeight - EDGE,
        };
      } else {
        next = {
          before: el.scrollLeft > EDGE,
          after: el.scrollLeft + el.clientWidth < el.scrollWidth - EDGE,
        };
      }
      // An end counts as reached only when a user-driven scroll moves into it
      // from a position away from it. The initial position never counts.
      if (event?.type === "scroll" && interacted.current) {
        if (prev.current.before && !next.before) retire(first);
        if (prev.current.after && !next.after) retire(last);
      }
      prev.current = next;
      setMore((p) => (p.before === next.before && p.after === next.after ? p : next));
    };
    update();
    INTERACTION_EVENTS.forEach((n) => el.addEventListener(n, markInteracted, { passive: true }));
    el.addEventListener("scroll", update, { passive: true });
    let ro;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(update);
      ro.observe(el);
      Array.from(el.children).forEach((c) => ro.observe(c));
    }
    const imgs = Array.from(el.querySelectorAll("img"));
    imgs.forEach((img) => img.addEventListener("load", update));
    window.addEventListener("resize", update);
    return () => {
      INTERACTION_EVENTS.forEach((n) => el.removeEventListener(n, markInteracted));
      el.removeEventListener("scroll", update);
      ro?.disconnect();
      imgs.forEach((img) => img.removeEventListener("load", update));
      window.removeEventListener("resize", update);
    };
  }, [targetRef, axis, hintKey, first, last]);

  const allowed = (side) => !sides || sidesKey.split(",").includes(side);
  const show = (side, more) => more && allowed(side) && !seen[side];
  const common = { color, backdrop, shadow };
  return (
    <div
      aria-hidden="true"
      data-testid="scroll-hint"
      style={{
        position: placement,
        top: insetTop,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 40,
        pointerEvents: "none",
      }}
    >
      <Arrow direction={first} visible={show(first, more.before)} small={axis === "y"} {...common} />
      <Arrow direction={last} visible={show(last, more.after)} {...common} />
    </div>
  );
}
