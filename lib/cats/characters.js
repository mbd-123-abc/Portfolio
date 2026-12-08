// Per-character configuration (Requirements 8, 10, 12). Speeds are px/s at the
// reference art height; weights drive chooseBehavior in simulation.js.

export const CHARACTERS = {
  ginger: {
    walkSpeed: 90,
    runSpeed: 400,
    weights: { idle: 4, watch: 3, sleep: 3, groom: 2, eat: 1.5, roam: 1.5, stretch: 1, meow: 1 },
    sleepSpots: ["rug", "counter"],
    sleepPose: "curl",
    startle: { nearPx: 200, fastPxPerS: 800, fastNearPx: 250, clickPx: 250, freezeMs: [300, 600] },
    approach: { stillMs: 3000, withinPx: 300, stopPx: 60 },
  },
  shadow: {
    walkSpeed: 54,
    runSpeed: 160,
    weights: { sleep: 5, idle: 4, groom: 2, stretch: 1, roam: 1, eat: 1, meow: 0.3 },
    sleepSpots: "anywhere",
    sleepPose: "sprawl",
    guard: { holdMs: [3000, 6000] },
    stayNearGingerPx: 300,
  },
};

export const CHARACTER_IDS = ["ginger", "shadow"];

/** Character for a cat id: 0 is Ginger, 1 is Shadow. */
export function characterForId(id) {
  return id === 1 ? "shadow" : "ginger";
}

export function getCharacter(character) {
  return CHARACTERS[character] || CHARACTERS.ginger;
}

/**
 * Surface ids a character may sleep on, or null for "any surface".
 * "counter" expands to both counter-top segments.
 */
export function sleepSurfaceIds(character) {
  const spots = getCharacter(character).sleepSpots;
  if (spots === "anywhere") return null;
  return spots.flatMap((s) => (s === "counter" ? ["counterLeft", "counterRight"] : [s]));
}
