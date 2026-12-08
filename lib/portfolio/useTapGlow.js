"use client";
import { useCallback, useState, useSyncExternalStore } from "react";

const PREFIX = "tapGlowSeen:";
const subscribe = () => () => {};
// false on the server and during hydration, true afterwards.
const useIsClient = () =>
  useSyncExternalStore(subscribe, () => true, () => false);

function readSeen(key) {
  try {
    return window.localStorage.getItem(PREFIX + key) !== null;
  } catch {
    return false;
  }
}

/** Glow on a tap area until the visitor activates it once on this device. */
export function useTapGlow(key) {
  const isClient = useIsClient();
  const [dismissed, setDismissed] = useState(false);

  const markSeen = useCallback(() => {
    try {
      window.localStorage.setItem(PREFIX + key, "1");
    } catch {
      // Storage unavailable (private mode): hide for this session only.
    }
    setDismissed(true);
  }, [key]);

  const glow = isClient && !dismissed && !readSeen(key);
  return { glow, markSeen };
}
