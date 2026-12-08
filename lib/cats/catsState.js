export const STORAGE_KEY = "catsUnlocked";
export const UNLOCK_EVENT = "cats:unlocked";

// In-memory fallback used when sessionStorage is unavailable or throws.
let memoryUnlocked = false;

function readStorage() {
  try {
    if (typeof window === "undefined" || !window.sessionStorage) return null;
    return window.sessionStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    return null;
  }
}

function writeStorage() {
  try {
    if (typeof window === "undefined" || !window.sessionStorage) return false;
    window.sessionStorage.setItem(STORAGE_KEY, "true");
    return true;
  } catch {
    return false;
  }
}

export function isUnlocked() {
  if (memoryUnlocked) return true;
  return readStorage() === true;
}

export function unlock() {
  memoryUnlocked = true;
  writeStorage();
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
    window.dispatchEvent(new Event(UNLOCK_EVENT));
  }
}

export function subscribe(cb) {
  if (typeof window === "undefined" || typeof window.addEventListener !== "function") {
    return () => {};
  }
  const handler = () => cb();
  window.addEventListener(UNLOCK_EVENT, handler);
  return () => window.removeEventListener(UNLOCK_EVENT, handler);
}
