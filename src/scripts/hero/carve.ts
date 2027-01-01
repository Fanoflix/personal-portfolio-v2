import { mix } from "../dom";
import type { Point } from "./drawings";
import { chance, type Run } from "./fray";

const STEP = 0.6;
const UNEVEN = 0.12;
const LONGEST_CORNER = 1.8;
const EDGE = { least: 0.1, most: 0.52 };
const BEND = { least: 0.07, most: 0.42 };

function wave(at: number, seed: number) {
  const cell = Math.floor(at);
  const share = at - cell;
  const eased = share * share * (3 - 2 * share);
  const from = chance(cell + seed);
  return mix(from, chance(cell + 1 + seed), eased) - 0.5;
}

function dense(points: Point[]) {
  const line = points.slice(1).flatMap((to, i) => {
    const from = points[i];
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const count = Math.max(1, Math.ceil(length / STEP));
    return Array.from({ length: count }, (_, k): Point => [
      mix(from[0], to[0], k / count),
      mix(from[1], to[1], k / count),
    ]);
  });
  return [...line, points.at(-1)!];
}

function normal(from: Point, to: Point): Point {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  return [(from[1] - to[1]) / length, (to[0] - from[0]) / length];
}

function acrossAt(line: Point[], i: number): Point {
  const last = line.length - 1;
  const into = normal(line[Math.max(0, i - 1)], line[Math.max(1, i)]);
  const out = normal(line[Math.min(last - 1, i)], line[Math.min(last, i + 1)]);
  const sum = [into[0] + out[0], into[1] + out[1]];
  const length = Math.hypot(sum[0], sum[1]) || 1;
  const middle = [sum[0] / length, sum[1] / length];
  const facing = middle[0] * into[0] + middle[1] * into[1];
  const reach = Math.min(LONGEST_CORNER, 1 / Math.max(0.01, facing));
  return [middle[0] * reach, middle[1] * reach];
}

export interface Blade {
  spine: Point[];
  over: number[];
  under: number[];
  width: number;
}

function blade(
  points: Point[],
  width: number,
  rough: number,
  seed: number,
): Blade {
  const spine = dense(points);
  const edge = width * mix(EDGE.least, EDGE.most, rough);
  const bend = width * mix(BEND.least, BEND.most, rough);
  const half = (width / 2) * (1 + (chance(seed + 4.3) - 0.5) * UNEVEN);
  const side = (way: number) =>
    spine.map((_, i) => {
      const bow = wave(i / 9, seed * 7 + 3) * bend;
      const chip = wave(i / 2.1, seed * 11 + way * 5) * edge;
      return bow + way * (half + chip);
    });
  return { spine, over: side(1), under: side(-1), width };
}

export const carved = (
  runs: Pick<Run, "points">[],
  width: number,
  rough: number,
) => runs.map(({ points }, index) => blade(points, width, rough, index + 1));

export function ribbon(
  points: Point[],
  { over, under }: Blade,
  sizeAt: (index: number) => number,
) {
  if (points.length < 2) {
    return "";
  }
  const left: string[] = [];
  const right: string[] = [];
  points.forEach(([x, y], i) => {
    const [aside, down] = acrossAt(points, i);
    const size = sizeAt(i);
    const edge = (by: number) =>
      `${(x + aside * by * size).toFixed(2)} ${(y + down * by * size).toFixed(2)}`;
    left.push(edge(over[i]));
    right.push(edge(under[i]));
  });
  return `M${left.join("L")}L${right.reverse().join("L")}Z`;
}

export function segment(from: Point, to: Point, half: number) {
  const [aside, down] = normal(from, to);
  const corner = ([x, y]: Point, way: number) =>
    `${(x + aside * half * way).toFixed(2)} ${(y + down * half * way).toFixed(2)}`;
  return `M${corner(from, 1)}L${corner(to, 1)}L${corner(to, -1)}L${corner(from, -1)}Z`;
}
