// Shared constants for the secret-code cats simulation.

/** Viewport width (px) below which the mobile layout and cat scale apply. */
export const MOBILE_BREAKPOINT = 768;

/** Fraction of the viewport height used by cats on non-cafe pages (bottom band). */
export const EDGE_BAND = 0.2;

/** Default cat size (px) on desktop. */
export const BASE_CAT_SIZE = 96;

/** Maximum cat size as a fraction of viewport width below the breakpoint. */
export const MOBILE_CAT_MAX_FRACTION = 0.2;

// Personality reactions (px values are scaled by pxScale(rect) on the cafe page).
export const SUDDEN_MOVE_PX_PER_S = 350; // a pointer faster than this is a "sudden" move
export const APPROACH_BACKOFF_FACTOR = 1.2; // approach ends when the pointer leaves 1.2 x the trigger radius
export const STARTLE_RUN_STOP_PX = 80; // Ginger stops this close to Shadow
export const STARTLE_RUN_CAP_MS = 8000;
export const STARTLE_COOLDOWN_MS = [2000, 4000]; // after a startle ends, before the next one
export const APPROACH_HOLD_MS = 4000; // how long Ginger stays by a still pointer
export const APPROACH_COOLDOWN_MS = 10000;
export const PET_MS = 600; // pet reaction lingers this long after hover ends
export const TAP_PET_MS = 1200;
export const BELLY_UP_CHANCE = 0.3;
export const GUARD_WALK_CAP_MS = 6000;
export const SHADOW_BLINK_NEAR_PX = 300;
export const SHADOW_BLINK_EVERY_MS = 4000;
export const SHADOW_BLINK_MS = 900;
export const SHADOW_PET_MS = 1200;
export const SHADOW_PET_COOLDOWN_MS = 3000;

// Behaviors
export const BEHAVIORS = ["roam", "idle", "watch", "sleep", "eat", "meow", "groom", "stretch"];

/** Behavior durations in ms as [min, max]. Roam has no fixed duration. */
export const BEHAVIOR_DURATIONS_MS = {
  idle: [6000, 20000],
  watch: [6000, 20000],
  sleep: [15000, 40000],
  eat: [3000, 6000],
  meow: [1000, 2000],
  groom: [3000, 5000],
  stretch: [2000, 3000],
};
/** Walking speed in px per second. */
export const WALK_SPEED_PX_PER_S = 120;
