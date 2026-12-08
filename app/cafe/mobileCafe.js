/*Mahika Bagri*/ 
/*August 1 2026*/ 
"use client";

import Link from "next/link";
import GlowLink from "../components/GlowLink.js";
import { useEffect, useRef, useState } from "react";
import ScrollHint from "../components/ScrollHint.js";

// Where the page starts horizontally: percent of the image width scrolled past on load.
export const LISTED_LEFT_PERCENT = 12;

export default function MobileCafe() {
  const scrollerRef = useRef(null);
  const [secretCodeVisibility, setSecretCodeVisibility] = useState(false);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const place = () => {
      el.scrollLeft = Math.max(0, (el.scrollWidth * LISTED_LEFT_PERCENT) / 100);
    };
    place();
    const id = window.requestAnimationFrame(place);
    const img = el.querySelector("img");
    img?.addEventListener("load", place);
    return () => {
      window.cancelAnimationFrame(id);
      img?.removeEventListener("load", place);
    };
  }, []);

  return (
    <>
    <div 
      ref={scrollerRef}
      className="w-full overflow-x-auto overflow-y-hidden" 
      style={{ height: "100dvh" }}
    > 
    
      <div className="relative inline-block h-full min-w-full">
        
        <img 
          src="/Cafe.png" 
          alt="Cafe Projects" 
          className="h-full max-w-none block" 
          style={{ height: "100dvh" }}
        />

   
        <GlowLink
          glowKey="cafe:coding" href="/coding"
          aria-label="Coding projects" className="absolute z-10"
          style={{ top: "30%", left: "55%", width: "12%", height: "13%" }}
        />
        <GlowLink
          glowKey="cafe:writing" href="/writing"
          aria-label="Writing" className="absolute z-10"
          style={{ top: "15%", left: "3%", width: "9%", height: "15%" }}
        />
        <GlowLink
          glowKey="cafe:contact" href="/contact"
          aria-label="Contact" className="absolute z-10"
          style={{ top: "72%", left: "89.5%", width: "9%", height: "8%" }}
        />
        <GlowLink
          glowKey="cafe:menu" href="/menu"
          aria-label="Menu" className="absolute z-10"
          style={{ top: "44%", left: "82%", width: "9%", height: "4%" }}
        />
        <GlowLink
          glowKey="cafe:currentread" href="/currentread"
          aria-label="Current read" className="absolute z-10"
          style={{ top: "59.5%", left: "35%", width: "8%", height: "7%" }}
        />
        <GlowLink
          glowKey="cafe:journal" href="/journal"
          aria-label="Journal" className="absolute z-10"
          style={{ top: "61%", left: "21.3%", width: "9%", height: "6%" }}
        />
        <button
          type="button"
          aria-label="Show the secret code"
          className="absolute z-10"
          onClick={() => setSecretCodeVisibility((v) => !v)}
          style={{
            // Centre of the desktop rect (top 25%, left 68%, 1% x 2%).
            top: "24%",
            left: "73%",
            width: "1%",
            height: "2%",
            minWidth: "32px",
            minHeight: "32px",
            transform: "translate(-50%, -50%)",
            cursor: "pointer",
          }}
        >
          {secretCodeVisibility ? (
            <span style={{ position: "absolute", top: "350%", left: "400%", whiteSpace: "nowrap" }}>
              <span className="speech-bubble">3SPR3SS0</span>
            </span>
          ) : null}
        </button>
      </div>
    </div>
    <ScrollHint hintKey="cafe" targetRef={scrollerRef} axis="x" />
    </>
  );
}
