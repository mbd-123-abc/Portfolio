/*Mahika Bagri*/
/*October 25 2026*/
"use client";

import Link from "next/link";
import { useRef } from "react";
import GlowLink from "../components/GlowLink.js";
import ScrollHint from "../components/ScrollHint.js";

const W = 365;
const H = 675;
const pctX = (x) => `${(x / W) * 100}%`;
const pctY = (y) => `${(y / H) * 100}%`;

// Book bounding box measured from the artwork pixels (365x675).
const BOOK = { left: 30, top: 225, right: 270, bottom: 555 };

function isHttpUrl(value) {
  if (typeof value !== "string") return false;
  try {
    const u = new URL(value.trim());
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export default function MobileCurrentread() {
  const scrollerRef = useRef(null);
  const current_read = process.env.NEXT_PUBLIC_CURRENT_READ;
  const quote = process.env.NEXT_PUBLIC_CURRENT_READ_QUOTE;

  return (
    <>
    <ScrollHint hintKey="currentread" targetRef={scrollerRef} axis="y" />
    <main ref={scrollerRef} style={{ height: "100dvh", overflowY: "auto" }}>
      <div
        style={{
          position: "relative",
          width: "100vw",
          maxWidth: "480px",
          margin: "0 auto",
          aspectRatio: `${W} / ${H}`,
          containerType: "inline-size",
        }}
      >
        <img
          src="/CurrentReadMobile.png"
          alt="Current read"
          style={{ width: "100%", height: "100%", display: "block" }}
        />
        {isHttpUrl(current_read) && (
          <GlowLink
            glowKey="currentread:book" href={current_read.trim()}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open my current read"
            className=""
            style={{
              position: "absolute",
              left: pctX(BOOK.left),
              top: pctY(BOOK.top),
              width: pctX(BOOK.right - BOOK.left),
              height: pctY(BOOK.bottom - BOOK.top),
              zIndex: 4,
            }}
          />
        )}
        {/* Quote text: edit position and size here. */}
        <div
          style={{
            position: "absolute",
            top: "82.5%",
            left: "10%",
            width: "90%",
            color: "#00000",
            fontFamily: "var(--font-permanentMarker), cursive",
            fontSize: "4cqw",
            whiteSpace: "pre-line",
            zIndex: 5,
          }}
        >
          {quote}
        </div>
      </div>
      <Link
        href="/cafe"
        style={{ position: "fixed", top: 8, left: 8, width: 80, zIndex: 50 }}
      >
        <img src="/HomeButton.png" alt="Home Button" style={{ width: "100%", display: "block" }} />
      </Link>
    </main>
    </>
  );
}
