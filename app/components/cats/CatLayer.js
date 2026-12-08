"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import useCatSimulation, { measureArtRect } from "../../../lib/cats/useCatSimulation";
import { catSizeFor } from "../../../lib/cats/bounds";
import { MOBILE_BREAKPOINT } from "../../../lib/cats/constants";
import { BOWLS, SURFACES, catSizeForRect, toScreen } from "../../../lib/cats/cafeArt";
import GingerSprite from "./GingerSprite";
import ShadowSprite from "./ShadowSprite";
import FoodBowl from "./FoodBowl";

// Page content uses z-index <= 10, ScrollHint 40, fixed overlays 49/50.
// The cats sit above content and below those.
const LAYER_Z_INDEX = 30;

// Bowl width as a fraction of cat size, and where the bowl's base sits in its box.
const BOWL_SCALE = 0.65;
const BOWL_BASE = 0.95;

// Sprite svg aspect (height / width) and ground line (fraction of svg height).
const SPRITE_GEOMETRY = [
  { aspect: 0.9, ground: 84.4 / 90 }, // Ginger: viewBox 100 x 90
  { aspect: 100 / 120, ground: 92 / 100 }, // Shadow: viewBox 120 x 100
];

// Debug overlay (?catsDebug=1): surface segments, bowl points and cat feet.
function debugMarkup(rect, catRefList) {
  if (!(rect.width > 0)) return "";
  let out = "";
  for (const sf of SURFACES) {
    const a = toScreen({ u: sf.u0, v: sf.v }, rect);
    const b = toScreen({ u: sf.u1, v: sf.v }, rect);
    out += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#00e" stroke-width="3"/>`;
    out += `<text x="${a.x}" y="${a.y - 4}" fill="#00e" font-size="12">${sf.id}</text>`;
  }
  for (const [k, bp] of Object.entries(BOWLS)) {
    const p = toScreen(bp, rect);
    out += `<circle cx="${p.x}" cy="${p.y}" r="5" fill="#e00"/><text x="${p.x + 7}" y="${p.y}" fill="#e00" font-size="12">${k}</text>`;
  }
  for (const r of catRefList) {
    const n = r.current;
    if (!n) continue;
    const bb = n.getBoundingClientRect();
    out += `<circle cx="${bb.left + bb.width / 2}" cy="${bb.bottom}" r="4" fill="#0a0"/>`;
  }
  return out;
}

function readViewport() {
  if (typeof window === "undefined") return { w: 0, h: 0 };
  return { w: window.innerWidth, h: window.innerHeight };
}

/** Error boundary: any cat error renders nothing instead of breaking the page. */
class CatErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {}
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function CatLayerInner() {
  const pathname = usePathname();
  const zone = pathname === "/cafe" ? "cafe" : "edge";

  const [viewport, setViewport] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const update = () => {
      const v = readViewport();
      setViewport((prev) => (prev.w === v.w && prev.h === v.h ? prev : v));
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const isMobile = viewport.w > 0 && viewport.w < MOBILE_BREAKPOINT;

  const size = catSizeFor(viewport);

  const sim = useCatSimulation({ zone, isMobile });
  const { catRefs, views, onCatPointer } = sim;

  // Bowls follow the live art rect every frame (desktop: object-contain; mobile:
  // the scrolling <img>), written straight to the DOM like the cats.
  const bowlRefs = useRef({ ginger: null, shadow: null });
  const debugRef = useRef(null);
  useEffect(() => {
    if (zone !== "cafe") return undefined;
    let raf = 0;
    const debug = new URLSearchParams(window.location.search).get("catsDebug") === "1";
    const frame = () => {
      const rect = measureArtRect("cafe", isMobile);
      if (debug && debugRef.current) debugRef.current.innerHTML = debugMarkup(rect, catRefs);
      for (const key of ["ginger", "shadow"]) {
        const node = bowlRefs.current[key];
        if (!node) continue;
        if (!(rect.width > 0 && rect.height > 0)) {
          node.style.visibility = "hidden";
          continue;
        }
        const w = Math.max(20, catSizeForRect(rect) * BOWL_SCALE);
        const h = w * (40 / 60);
        const p = toScreen(BOWLS[key], rect);
        node.style.zIndex = String(Math.round(p.y));
        node.style.visibility = "visible";
        node.style.width = `${w.toFixed(1)}px`;
        node.style.transform = `translate3d(${(p.x - w / 2).toFixed(1)}px, ${(p.y - h * BOWL_BASE).toFixed(1)}px, 0)`;
      }
      raf = window.requestAnimationFrame(frame);
    };
    raf = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(raf);
  }, [zone, isMobile, catRefs]);

  const holdRef = useRef([false, false]);

  const handlers = (id) => ({
    onPointerEnter: () => onCatPointer(id, "hover"),
    onPointerLeave: () => {
      holdRef.current[id] = false;
      onCatPointer(id, "leave");
    },
    onPointerDown: () => {
      holdRef.current[id] = true;
      onCatPointer(id, "hold");
    },
    onPointerUp: () => {
      if (holdRef.current[id]) {
        holdRef.current[id] = false;
        onCatPointer(id, "tap");
      }
    },
    onPointerCancel: () => {
      holdRef.current[id] = false;
      onCatPointer(id, "leave");
    },
  });

  return (
    <div
      aria-hidden="true"
      data-cat-layer="true"
      style={{
        position: "fixed",
        inset: 0,
        pointerEvents: "none",
        overflow: "hidden",
        zIndex: LAYER_Z_INDEX,
      }}
    >
      {zone === "cafe" && (
        <svg
          ref={debugRef}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 100000 }}
        />
      )}
      {zone === "cafe" &&
        ["ginger", "shadow"].map((key) => (
          <div
            key={key}
            ref={(node) => {
              bowlRefs.current[key] = node;
            }}
            data-bowl={key}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: 0,
              visibility: "hidden",
              pointerEvents: "none",
            }}
          >
            <div
              style={{
                position: "absolute",
                left: "6%",
                right: "6%",
                bottom: "-4%",
                height: "16%",
                borderRadius: "50%",
                background: "radial-gradient(ellipse at center, rgba(70,40,25,0.4) 0%, rgba(70,40,25,0.18) 55%, rgba(70,40,25,0) 100%)",
              }}
            />
            <FoodBowl variant={key} size={60} style={{ position: "relative", width: "100%", height: "auto" }} />
          </div>
        ))}
      {[0, 1].map((id) => (
        <div
          key={id}
          ref={catRefs[id]}
          data-cat-id={id}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            pointerEvents: "auto",
            touchAction: "none",
            willChange: "transform",
          }}
          {...handlers(id)}
        >
          {(() => {
            const v = views[id];
            const px = v.size > 0 ? v.size : size || 96;
            const Sprite = id === 0 ? GingerSprite : ShadowSprite;
            const moodProps = id === 0 ? { smiling: Boolean(v.smiling) } : { content: Boolean(v.content) };
            const dims = SPRITE_GEOMETRY[id];
            // Wrapper is px x px with its bottom-center on the cat's feet. The sprite
            // is bottom-aligned, then lowered so its ground line meets the bottom edge.
            const svgH = px * dims.aspect;
            return (
              <Sprite
                pose={v.pose}
                facing={v.facing}
                size={px}
                heart={v.heart}
                purr={v.purr}
                {...moodProps}
                style={{
                  position: "absolute",
                  left: 0,
                  bottom: 0,
                  transform: `translateY(${(svgH * (1 - dims.ground)).toFixed(1)}px)`,
                }}
              />
            );
          })()}
        </div>
      ))}
    </div>
  );
}

export default function CatLayer() {
  return (
    <CatErrorBoundary>
      <CatLayerInner />
    </CatErrorBoundary>
  );
}
