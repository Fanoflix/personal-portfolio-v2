import { clamp, mix } from "../dom";
import { easeOut, expoOut } from "../motion";
import type { Point } from "./drawings";
import { chance } from "./fray";
import type { Ground } from "./ground";
import type { Look } from "./look";

interface Kind {
  count: number;
  lasts: number[];
  from: number[];
  reach: number[];
  long: number[];
  width: number[];
  angle: number[];
}

const KINDS: Kind[] = [
  {
    count: 20,
    lasts: [0.16, 0.3],
    from: [6, 26],
    reach: [70, 190],
    long: [16, 46],
    width: [2.2, 5],
    angle: [0.22, 1.2],
  },
  {
    count: 16,
    lasts: [0.2, 0.4],
    from: [20, 60],
    reach: [150, 420],
    long: [14, 60],
    width: [1.4, 2.8],
    angle: [0.015, 0.1],
  },
];

const SLASH_LASTS = 130;
const SLASH_WIDTH = 5.5;
const SLASH_STEP = 9;

const spot = ([x, y]: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`;

function dash(
  { lasts, from, reach, long, width, angle }: Kind,
  ground: Ground,
  base: number,
  scale: number,
  seed: number,
) {
  const pick = ([least, most]: number[], salt: number, bias = 1) =>
    mix(least, most, chance(seed * 2.7 + salt) ** bias);
  const gone = ground.since / pick(lasts, 0.1);
  if (gone >= 1) {
    return "";
  }
  const way = seed % 2 ? 1 : -1;
  const force = mix(0.6, 1, ground.force) * scale;
  const turn = pick(angle, 0.3);
  const start = ground.foot + pick(from, 0.7) * scale;
  const head = start + pick(reach, 0.5, 1.5) * force * expoOut(gone);
  const size = pick(long, 0.6) * force * (1 - easeOut(clamp(gone, 0, 1)) ** 3);
  const tail = Math.max(start, head - size);
  const half = (pick(width, 0.9) * scale * (1 - gone ** 3)) / 2;
  const cos = Math.cos(turn) * way;
  const sin = Math.sin(turn);
  const at = (far: number, side: number): Point => [
    ground.x + cos * far + sin * side,
    base - sin * far - Math.abs(cos) * side - 2 * scale,
  ];
  const thick = mix(tail, head, 0.72);
  return `M${spot(at(tail, 0))}L${spot(at(thick, half))}L${spot(at(head, 0))}L${spot(at(thick, -half))}Z`;
}

export function burstOf(
  ground: Ground,
  base: number,
  scale: number,
  { streaks }: Look,
) {
  if (ground.since <= 0) {
    return "";
  }
  return KINDS.flatMap((kind, group) =>
    Array.from({ length: Math.round((kind.count * streaks) / 100) }, (_, i) =>
      dash(kind, ground, base, scale, group * 100 + i),
    ),
  ).join("");
}

export function slashOf(
  since: number,
  climbs: number,
  [x, y]: Point,
  slope: number,
  high: number,
) {
  const gone = (since - climbs) / SLASH_LASTS;
  if (since <= 0 || gone >= 1) {
    return "";
  }
  const at = (share: number, side: number): Point => [
    x + high * share * slope + side,
    y - high * share + side * slope,
  ];
  const faded = Math.max(0, gone);
  const top = climbs ? clamp(since / climbs, 0, 1) : 1 - faded ** 2;
  const half = (SLASH_WIDTH * (1 - faded)) / 2;
  const count = Math.ceil((high * top) / SLASH_STEP);
  const edge = (way: number) =>
    Array.from({ length: count + 1 }, (_, i) => {
      const full = Math.sin(Math.PI * (i / count) ** 0.6);
      const sway = Math.sin(i * 0.8) * 1.3 + (chance(i * 0.77) - 0.5) * 2.4;
      const torn = 0.25 + 1.1 * chance(i * 1.9 + way);
      return at((top * i) / count, sway + way * half * full * torn);
    });
  return `M${[...edge(1), ...edge(-1).reverse()].map(spot).join("L")}Z`;
}
