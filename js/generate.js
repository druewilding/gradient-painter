// Makes new gradients: a surprise, or today's from daily-color. Shared by
// fancy-gradients and gradient-painter (keep the two copies the same).
//
// Colours are picked in OKLCH, where lightness and strength stay even all the
// way round the colour wheel, so any hue looks as good as any other.

import { getDailyPalette, oklch, toOklch } from "https://unpkg.com/daily-color@4/dist/daily-color.js";

import { withAlpha } from "./gradient.js";

const adjectives = [
  "cosmic",
  "velvet",
  "dreamy",
  "electric",
  "sunny",
  "misty",
  "midnight",
  "candy",
  "lucky",
  "fizzy",
  "mellow",
  "wild",
  "quiet",
  "golden",
  "sleepy",
  "fancy",
  "secret",
  "giddy",
  "frosty",
  "glowing",
];

const nouns = [
  "lagoon",
  "sundae",
  "nebula",
  "meadow",
  "lantern",
  "comet",
  "orchard",
  "harbour",
  "festival",
  "sorbet",
  "aurora",
  "garden",
  "disco",
  "tide",
  "ember",
  "marmalade",
  "parade",
  "galaxy",
  "picnic",
  "lullaby",
];

// Colour schemes, as turns round the colour wheel from the first hue. Not
// straight opposites: where those fade through each other they make grey.
const schemes = [
  [0, 30, -30, 60], // next-door neighbours
  [0, 40, 80, -40], // a wider spread of neighbours
  [0, 120, 240], // a triangle
  [0, 150, 210, 15], // one and the two beside its opposite
];

// Yellows go olive and brown when they're dark, so keep them light
function bright(lightness, chroma, hue) {
  const yellowish = hue > 65 && hue < 125;
  return oklch(yellowish ? Math.max(lightness, 0.82) : lightness, chroma, hue);
}

/**
 * A brand new gradient, never seen before. Its type is picked at random
 * (mostly blobs) unless asked for.
 */
export function surprise({ random = Math.random, type } = {}) {
  const between = (min, max) => min + random() * (max - min);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const base = between(0, 360);
  const turns = pick(schemes);
  const hue = () => (base + pick(turns) + between(-12, 12) + 360) % 360;
  const name = `${pick(adjectives)} ${pick(nouns)}`;
  const chance = random();
  const kind = type || (chance < 0.7 ? "blobs" : chance < 0.82 ? "linear" : chance < 0.9 ? "radial" : "conic");
  const stop = (turn) => ({ color: bright(between(0.6, 0.85), between(0.12, 0.2), (base + turn + 360) % 360) });

  if (kind === "linear") {
    const stops = turns.slice(0, random() < 0.5 ? 2 : 3);
    return { type: "linear", name, angle: Math.round(between(0, 72)) * 5, stops: stops.map(stop) };
  }
  if (kind === "radial") {
    return {
      type: "radial",
      name,
      x: Math.round(between(15, 85)),
      y: Math.round(between(15, 85)),
      stops: turns.slice(0, 3).map(stop),
    };
  }
  if (kind === "conic") {
    // Back to the first colour at the end, so there's no seam
    const stops = turns.map(stop);
    return {
      type: "conic",
      name,
      angle: Math.round(between(0, 72)) * 5,
      x: Math.round(between(30, 70)),
      y: Math.round(between(30, 70)),
      stops: [...stops, stops[0]],
    };
  }

  // On a dark background, a light one, or none (then the blobs are bigger, to
  // cover it)
  const mood = pick(["dark", "light", "none"]);
  const background = {
    dark: () => oklch(between(0.18, 0.26), between(0.05, 0.1), base),
    light: () => oklch(between(0.95, 0.98), between(0.01, 0.04), base),
    none: () => undefined,
  }[mood]();
  const lightness = { dark: [0.62, 0.85], light: [0.72, 0.9], none: [0.65, 0.9] }[mood];

  // Spread out: each blob in its own ninth of the picture, give or take
  const cells = shuffle(
    [0, 1, 2].flatMap((x) => [0, 1, 2].map((y) => [x, y])),
    random
  );
  const spot = (cell) => clamp(Math.round(10 + cell * 40 + between(-12, 12)));
  const blobs = cells.slice(0, Math.round(between(3, 6))).map(([x, y]) => ({
    x: spot(x),
    y: spot(y),
    color: withAlpha(bright(between(...lightness), between(0.13, 0.21), hue()), background ? between(0.7, 1) : 1),
    size: Math.round(background ? between(45, 85) : between(60, 100)),
  }));

  return { type: "blobs", name, background, blobs };
}

/** Today's gradient, from daily-color's colours of the day: the same all day */
export function today(date = new Date()) {
  const palette = getDailyPalette(date);
  const { c, h } = toOklch(palette.color);
  const random = seeded(dateKey(date));
  const cells = shuffle(
    [0, 1, 2].flatMap((x) => [0, 1, 2].map((y) => [x, y])),
    random
  );
  const spot = (cell) => clamp(Math.round(10 + cell * 40 + (random() - 0.5) * 20));
  const colors = [
    [palette.color, 70],
    [palette.analogous[0], 60],
    [palette.analogous[1], 60],
    [palette.triadic[0], 35],
    [palette.color, 45],
  ];
  return {
    type: "blobs",
    name: "today",
    about: date.toLocaleDateString("en-GB", { day: "numeric", month: "long" }),
    background: oklch(0.22, Math.min(c, 0.08), h),
    blobs: colors.map(([color, size], i) => ({
      x: spot(cells[i][0]),
      y: spot(cells[i][1]),
      color: withAlpha(color, 0.85),
      size,
    })),
  };
}

/** Today's colours from daily-color, for a palette */
export function todaysColors(date = new Date()) {
  const palette = getDailyPalette(date);
  const colors = [
    palette.color,
    ...palette.analogous,
    palette.complementary,
    ...palette.splitComplementary,
    ...palette.triadic,
    ...palette.tetradic,
  ];
  return [...new Set(colors)];
}

// ── Helpers ────────────────────────────────────────────────────────────────

function dateKey(date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join("-");
}

/** The same "random" numbers every time for the same text */
function seeded(text) {
  let seed = [...text].reduce((hash, char) => (Math.imul(hash, 31) + char.charCodeAt(0)) | 0, 7);
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function clamp(n) {
  return Math.min(100, Math.max(0, n));
}
