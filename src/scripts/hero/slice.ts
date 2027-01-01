import { mix } from "../dom";
import type { Point } from "./drawings";
import { strokesOf, write } from "./engraving";
import type { Scrap } from "./wreck";

export interface Blade {
  x: number;
  slope: number;
}

interface Chain {
  points: Point[];
  ends: [number, number];
  isLeft: boolean;
}

const JAG_STEP = 3;
const LEAST_AREA = 26;
const LEAST_SHARE = 0.05;
const LEAST_LINE = 6;

const jag = (y: number) => 1.1 * Math.sin(y * 1.1) + 0.9 * Math.sin(y * 0.47);

const edgeAt = ({ x, slope }: Blade, y: number) => x - y * slope + jag(y);

export const isLeftOf = (blade: Blade, [x, y]: Point) => x < edgeAt(blade, y);

const offBy = (blade: Blade, [x, y]: Point) => x - edgeAt(blade, y);

function crossing(blade: Blade, from: Point, to: Point): Point {
  const start = offBy(blade, from);
  const share = start / (start - offBy(blade, to));
  return [mix(from[0], to[0], share), mix(from[1], to[1], share)];
}

function seam(blade: Blade, from: number, to: number) {
  const count = Math.floor(Math.abs(to - from) / JAG_STEP);
  return Array.from({ length: count }, (_, i): Point => {
    const y = mix(from, to, (i + 1) / (count + 1));
    return [edgeAt(blade, y), y];
  });
}

function chainsOf(loop: Point[], blade: Blade, crossings: Point[]) {
  const sides = loop.map((point) => isLeftOf(blade, point));
  const start = sides.findIndex((side, i) => side !== sides.at(i - 1));
  if (start < 0) {
    return [];
  }
  const chains: Chain[] = [];
  const first = crossings.length;
  for (let i = 0; i < loop.length; i++) {
    const at = (start + i) % loop.length;
    const before = (at + loop.length - 1) % loop.length;
    if (sides[at] !== sides[before]) {
      const point = crossing(blade, loop[before], loop[at]);
      const last = chains.at(-1);
      if (last) {
        last.points.push(point);
        last.ends[1] = crossings.length;
      }
      chains.push({
        points: [point],
        ends: [crossings.length, first],
        isLeft: sides[at],
      });
      crossings.push(point);
    }
    chains.at(-1)!.points.push(loop[at]);
  }
  chains.at(-1)!.points.push(crossings[first]);
  return chains;
}

function joined(chains: Chain[], crossings: Point[], blade: Blade) {
  const order = crossings
    .map((_, i) => i)
    .sort((a, b) => crossings[a][1] - crossings[b][1]);
  const partner = new Map(
    order.map((crossing, i) => [crossing, order[i % 2 ? i - 1 : i + 1]]),
  );
  const left = new Set(chains);
  const loops: Point[][] = [];
  for (const chain of chains) {
    if (!left.has(chain)) {
      continue;
    }
    const loop: Point[] = [];
    let now: Chain | undefined = chain;
    let isForward = true;
    while (now) {
      left.delete(now);
      const { points, ends }: Chain = now;
      loop.push(...(isForward ? points : points.toReversed()));
      const out: number = ends[isForward ? 1 : 0];
      const next: number = partner.get(out)!;
      loop.push(...seam(blade, crossings[out][1], crossings[next][1]));
      now = [...left].find((other) => other.ends.includes(next));
      isForward = now?.ends[0] === next;
    }
    loops.push(loop);
  }
  return loops;
}

const areaOf = (loop: Point[]) =>
  Math.abs(
    loop.reduce((sum, [x, y], i) => {
      const [nextX, nextY] = loop[(i + 1) % loop.length];
      return sum + (x * nextY - nextX * y) / 2;
    }, 0),
  );

const largest = (loops: Point[][]) => Math.max(0, ...loops.map(areaOf));

function boxOf(loops: Point[][]): Scrap["box"] {
  const points = loops.flat();
  const across = points.map(([x]) => x);
  const down = points.map(([, y]) => y);
  return [
    Math.min(...across),
    Math.min(...down),
    Math.max(...across),
    Math.max(...down),
  ];
}

const lengthOf = (points: Point[]) =>
  points
    .slice(1)
    .reduce(
      (sum, [x, y], i) => sum + Math.hypot(x - points[i][0], y - points[i][1]),
      0,
    );

function partOf(path: string | undefined, blade: Blade, isLeft: boolean) {
  const runs = strokesOf(path ?? "").flatMap((stroke) => {
    const found: Point[][] = [[]];
    stroke.forEach((point, i) => {
      const before = stroke[i - 1];
      const isIn = isLeftOf(blade, point) === isLeft;
      if (before && isIn !== (isLeftOf(blade, before) === isLeft)) {
        found.at(-1)!.push(crossing(blade, before, point));
        if (!isIn) {
          found.push([]);
        }
      }
      if (isIn) {
        found.at(-1)!.push(point);
      }
    });
    return found;
  });
  return runs
    .filter((run) => lengthOf(run) > LEAST_LINE)
    .map(write)
    .join("");
}

function sliced(scrap: Scrap, blade: Blade): Scrap[] {
  const loops = strokesOf(scrap.body);
  const crossings: Point[] = [];
  const chains = loops.flatMap((loop) => chainsOf(loop, blade, crossings));
  const [left, top, right, bottom] = scrap.box;
  const middle: Point = [(left + right) / 2, (top + bottom) / 2];
  if (scrap.isVoid || !chains.length) {
    return [{ ...scrap, isLeft: isLeftOf(blade, middle) }];
  }
  const whole = loops.filter(
    (loop) => new Set(loop.map((point) => isLeftOf(blade, point))).size === 1,
  );
  const halves = [true, false].map((isLeft) => ({
    isLeft,
    loops: [
      ...joined(
        chains.filter((chain) => chain.isLeft === isLeft),
        crossings,
        blade,
      ),
      ...whole.filter((loop) => isLeftOf(blade, loop[0]) === isLeft),
    ],
  }));
  const sizes = halves.map((half) => largest(half.loops));
  const least = Math.max(LEAST_AREA, (sizes[0] + sizes[1]) * LEAST_SHARE);
  if (Math.min(...sizes) < least) {
    return [{ ...scrap, isLeft: sizes[0] > sizes[1] }];
  }
  return halves.map(({ isLeft, loops }) => ({
    ...scrap,
    isLeft,
    box: boxOf(loops),
    body: loops.map((loop) => `${write(loop)}Z`).join(""),
    lines: partOf(scrap.lines, blade, isLeft),
    marks: partOf(scrap.marks, blade, isLeft),
  }));
}

export const slice = (pieces: Scrap[], blade: Blade) =>
  pieces.flatMap((scrap) => sliced(scrap, blade));
