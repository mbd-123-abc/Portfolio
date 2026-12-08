"use client";
/*Mahika Bagri*/
/*August 10 2026*/

import Link from "next/link";
import GlowLink from "./components/GlowLink.js";

export default function DesktopEntry() {
  return (
    <div style={{ width: "100vw", height: "100vh" }}>
     <img
        src="/PortfolioEntry.png"
        alt="Portfolio Entrance"
        className="w-full h-full object-contain"
        priority
      />
      <GlowLink glowKey="entry:cafe" href="/cafe" className="absolute z-10"
      style={{
        top: "45.5%",
        left: "47.5%",
        width: "6.5%",
        height: "10.5%",
      }}
    />
    <GlowLink glowKey="entry:dailygrind" href="/dailygrind" className="absolute z-10"
      style={{
        top: "64.5%",
        left: "12%",
        width: "14%",
        height: "33%",
      }}
    />
    </div>
  );
}
