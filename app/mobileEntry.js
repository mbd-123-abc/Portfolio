/*Mahika Bagri*/ 
/*August 10 2025*/ 
"use client";

import Link from "next/link";
import GlowLink from "./components/GlowLink.js"; 
import { useEffect, useRef } from "react";
import ScrollHint from "./components/ScrollHint.js";

// Where the page starts horizontally: percent of the image width scrolled past on load.
export const LISTED_LEFT_PERCENT = 30;

export default function MobileEntry() { 
  const scrollerRef = useRef(null);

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
      style={{ height: "100dvh", overflowX: "auto", overflowY: "hidden" }}
    > 
      <div
        style={{ position: "relative", height: "100dvh", aspectRatio: "1536 / 1024" }}
      > 
        <img 
          src="/PortfolioEntry.png" 
          alt="Portfolio Entrance" 
          style={{ width: "100%", height: "100%", display: "block", maxWidth: "none" }}
        /> 
        <GlowLink 
          glowKey="entry:cafe" href="/cafe" 
          aria-label="Enter the cafe" className="absolute z-10" 
          style={{ top: "45.7%", left: "47%", width: "7.7%", height: "10%" }} 
        /> 
        <GlowLink 
          glowKey="entry:dailygrind" href="/dailygrind" 
          aria-label="Open the Daily Grind" className="absolute z-10" 
          style={{ top: "63%", left: "3%", width: "19%", height: "35%" }} 
        /> 
      </div>
    </div> 
    <ScrollHint hintKey="entry" targetRef={scrollerRef} axis="x" />
    </>
  ); 
}
