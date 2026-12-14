// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
// The lake is Stillwater Lake: a wooden dock on the left, open water to the right, and a
// fishing day that runs from 06:00 to 18:00.

export const FIELD = { width: 1280, height: 720, waterY: 300, dockTop: 288, dockEndX: 320 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One fishing day, in real seconds of play, covering 06:00 to 18:00. */
export const DAY_SECONDS = 300;
export const DAY_START_HOUR = 6;
export const DAY_END_HOUR = 18;

/** Where the bobber may land: shallows, mid-lake and the deep drop, left to right. */
export const SPOTS = [
  { id: 'shallows', name: 'Shallows', minX: 340, maxX: 620, depth: 1 },
  { id: 'mid', name: 'Mid-Lake', minX: 620, maxX: 920, depth: 2 },
  { id: 'deep', name: 'Deep Drop', minX: 920, maxX: 1240, depth: 3 },
];

/** Cast power: the rod tip throws the bobber this far per unit of power. */
export const CAST = { minX: 360, maxX: 1220, flySeconds: 0.55 };

/** The fight: lineOut starts here and the catch lands at 0. */
export const FIGHT = {
  lineOutStart: 100,
  reelBase: 15,
  reelPerLevel: 5,
  driftOut: 7,
  pullBase: 0.34,
  pullPerStrength: 0.22,
  followRelief: 0.45,
  snapTension: 0.92,
  snapSeconds: 0.7,
  slackTension: 0.12,
  slackSeconds: 2.5,
  escapeLineOut: 118,
};

/** Waiting for a bite, in seconds, before bait and weather adjust it. */
export const BITE = { min: 3.5, max: 9, nibbleSeconds: 1.6, windowSeconds: 1.4 };

/** The shop: three upgrade lines, each with two purchasable levels. */
export const SHOP = [
  { id: 'rod', name: 'Sturdy Rod', desc: 'Longer casts, stronger line', costs: [40, 90] },
  { id: 'reel', name: 'Smooth Reel', desc: 'Reel in faster', costs: [40, 90] },
  { id: 'bait', name: 'Golden Bait', desc: 'Rarer fish, quicker bites', costs: [30, 70] },
];

export const PALETTE = {
  backdrop: '#0d1b26',
  panel: '#12242ecc',
  panelSolid: '#12242e',
  text: '#f4efe4',
  muted: '#a8c0c8',
  gold: '#f2c94c',
  waterDeep: '#0e4a5e',
  waterShallow: '#2a7d8c',
  dock: '#7a5230',
  dockDark: '#5d3d22',
  line: '#e8e2d0',
  danger: '#e5534b',
  ok: '#58c98a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best day's earnings are kept between visits (this browser only). */
export const BEST_KEY = 'stillwater.best-day';
