"use client";
import Link from "next/link";
import { useTapGlow } from "../../lib/portfolio/useTapGlow.js";

export default function GlowLink({ glowKey, className = "", onClick, ...linkProps }) {
  const { glow, markSeen } = useTapGlow(glowKey);
  return (
    <Link
      {...linkProps}
      className={glow ? `${className} tap-glow`.trim() : className}
      onClick={(e) => {
        markSeen();
        onClick?.(e);
      }}
    />
  );
}
