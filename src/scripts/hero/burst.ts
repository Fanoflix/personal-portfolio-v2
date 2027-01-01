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
