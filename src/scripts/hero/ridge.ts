import { mix } from "../dom";
import { chance } from "./fray";
import { cornersOf, type Ground, groundAt } from "./ground";

export const RIDGE_STEP = 4;
export const RIDGE_COUNT = 1024;

const EDGE = 0.75;
const MOST_THICK = 2.5;
const LEAST = 0.3;
const BURR_CHANCE = 0.94;
const WAVES = [
  { every: 64, strength: 0.34 },
  { every: 16, strength: 0.3 },
  { every: 4, strength: 0.3 },
  { every: 1, strength: 0.36 },
];

function wave(index: number, every: number, seed: number) {
  const count = RIDGE_COUNT / every;
  const at = index / every;
  const from = Math.floor(at);
  const value = (i: number) => chance((i % count) + seed) * 2 - 1;
  return mix(value(from), value(from + 1), at - from);
}

const heightsOf = (seed: number) =>
  Array.from({ length: RIDGE_COUNT }, (_, i) =>
    WAVES.reduce(
      (sum, { every, strength }) =>
        sum + wave(i, every, seed + every) * strength,
      0,
    ),
  );

const top = heightsOf(3.7);
const bottom = heightsOf(51.3);

const wrap = (index: number) =>
  ((index % RIDGE_COUNT) + RIDGE_COUNT) % RIDGE_COUNT;

const burr = (index: number, seed: number) =>
  Math.max(0, chance(index + seed) - BURR_CHANCE) / (1 - BURR_CHANCE);

interface Ridge {
  middle: number;
  base: number;
  half: number;
  bold: number;
  jag: number;
  ground: Ground;
}

export function ridgePath({ middle, base, half, bold, jag, ground }: Ridge) {
  const high = base + EDGE - bold;
  const low = base + EDGE;
  const size = (1 + bold * 0.35) * jag;
  const count = Math.ceil(half / RIDGE_STEP);
  const spots = Array.from({ length: count * 2 + 1 }, (_, i) => {
    const at = wrap(i - count + RIDGE_COUNT / 2);
    const aside = (chance(at + 0.4) - 0.5) * RIDGE_STEP * 0.9 * jag;
    return { at, across: middle + (i - count) * RIDGE_STEP + aside };
  });
  const corners = cornersOf(ground).flat();
  if (corners.length) {
    spots.push(
      ...corners.map(([across]) => ({
        at: wrap(Math.round((across - middle) / RIDGE_STEP) + RIDGE_COUNT / 2),
        across,
      })),
    );
    spots.sort((a, b) => a.across - b.across);
  }
  const over: string[] = [];
  const under: string[] = [];
  for (const { at, across } of spots) {
    const x = across.toFixed(1);
    const dip = groundAt(across, ground);
    const tilt = groundAt(across + 1, ground) - groundAt(across - 1, ground);
    const thick = Math.min(MOST_THICK, Math.hypot(1, tilt / 2));
    const up = top[at] * (top[at] > 0 ? 1.5 : 1.3) + burr(at, 0.2) * 1.8;
    const down = bottom[at] * (bottom[at] > 0 ? 1 : 1.8) + burr(at, 0.8) * 1.4;
    const crest =
      base - (base - Math.min(high - up * size, base - EDGE)) * thick;
    const foot = Math.max(low + down * size, base - EDGE + LEAST);
    over.push(`${x} ${(crest + dip).toFixed(2)}`);
    under.push(`${x} ${(foot + dip).toFixed(2)}`);
  }
  return `M${over.join("L")}L${under.reverse().join("L")}Z`;
}

export function ridgeStrip() {
  const canvas = document.createElement("canvas");
  canvas.width = RIDGE_COUNT;
  canvas.height = 1;
  const context = canvas.getContext("2d")!;
  const strip = context.createImageData(RIDGE_COUNT, 1);
  top.forEach((height, i) => {
    const value = Math.round(255 * (0.5 + height / 2.6));
    strip.data.set([value, value, value, 255], i * 4);
  });
  context.putImageData(strip, 0, 0);
  return canvas;
}
