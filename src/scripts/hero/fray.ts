import { mix } from "../dom";
import type { Point } from "./drawings";

export interface Run {
  points: Point[];
  isLooseStart: boolean;
  isLooseEnd: boolean;
}

const CURL = 2.6;
const LOOK_BACK = 7;
const SHORT_CHANCE = 0.32;
const FULL_FADE = 44;

export const FADE_STEPS = 4;

export const chance = (seed: number) => {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
};

const gap = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);

const lengthOf = (points: Point[]) =>
  points.slice(1).reduce((sum, point, i) => sum + gap(points[i], point), 0);

const write = ([x, y]: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`;

export function readRuns(text: string): Run[] {
  return text.split(";").map((line) => {
    const [flags, ...steps] = line.split(" ").map(Number);
    const points: Point[] = [];
    let x = 0;
    let y = 0;
    for (let i = 0; i < steps.length; i += 2) {
      x += steps[i];
      y += steps[i + 1];
      points.push([x / 10, y / 10]);
    }
    return {
      points,
      isLooseStart: (flags & 1) > 0,
      isLooseEnd: (flags & 2) > 0,
    };
  });
}

function cutEnd(points: Point[], by: number) {
  const kept = points.slice();
  let left = by;
  while (kept.length > 1) {
    const last = kept.at(-1)!;
    const before = kept.at(-2)!;
    const length = gap(before, last);
    if (length > left) {
      const share = left / length;
      kept[kept.length - 1] = [
        mix(last[0], before[0], share),
        mix(last[1], before[1], share),
      ];
      return kept;
    }
    left -= length;
    kept.pop();
  }
  return kept;
}

export function hair(
  points: Point[],
  reach: number,
  width: number,
  seed: number,
) {
  const root = points.at(-1)!;
  const back = cutEnd(points, LOOK_BACK).at(-1)!;
  const angle = Math.atan2(root[1] - back[1], root[0] - back[0]);
  const tilt = angle + (chance(seed + 0.7) - 0.5) * 0.7;
  const half = width / 2;
  const side: Point = [-Math.sin(angle) * half, Math.cos(angle) * half];
  const middle = (way: number): Point => [
    root[0] + Math.cos(angle) * reach * 0.55 + side[0] * way,
    root[1] + Math.sin(angle) * reach * 0.55 + side[1] * way,
  ];
  const tip: Point = [
    root[0] + Math.cos(tilt) * reach,
    root[1] + Math.sin(tilt) * reach,
  ];
  const left: Point = [root[0] + side[0], root[1] + side[1]];
  const right: Point = [root[0] - side[0], root[1] - side[1]];
  return `M${write(left)}Q${write(middle(1))} ${write(tip)}Q${write(middle(-1))} ${write(right)}Z`;
}

function loosen(
  points: Point[],
  share: number,
  width: number,
  seed: number,
  shortCorners: Set<string>,
) {
  const length = lengthOf(points);
  const size = chance(seed + 0.3);
  const corner = write(points.at(-1)!);
  if (chance(seed) < SHORT_CHANCE && !shortCorners.has(corner)) {
    shortCorners.add(corner);
    const short = share * Math.min(2 + size * 5, length * 0.35);
    return { points: cutEnd(points, short), hair: "" };
  }
  const curl = Math.min(CURL * Math.min(1, share * 4), length * 0.3);
  const straight = cutEnd(points, curl);
  const reach = curl + share * Math.min(6 + size ** 1.6 * 21, length * 0.8);
  return { points: straight, hair: hair(straight, reach, width, seed) };
}

function splitEnd(points: Point[], by: number, isWhole: boolean) {
  const head = cutEnd(points, by);
  const rest = points.slice(head.length - Number(isWhole));
  return { head, tail: [head.at(-1)!, ...rest] };
}

export const fadeAt = (step: number, rough: number) =>
  1 - 0.9 * (1 - (1 - rough) ** 2) * (step / FADE_STEPS);

const draw = (points: Point[]) => `M${points.map(write).join("L")}`;

export function frayed(
  runs: Run[],
  share: number,
  rough: number,
  width: number,
  isWhole = false,
) {
  let lines = "";
  let hairs = "";
  const fades = Array.from({ length: FADE_STEPS }, () => "");
  const shortCorners = new Set<string>();
  const finish = (line: Point[], seed: number) => {
    let points = line;
    if (share) {
      const end = loosen(line, share, width, seed, shortCorners);
      points = end.points;
      hairs += end.hair;
    }
    const length = lengthOf(points);
    const depth = Math.ceil(FADE_STEPS * Math.min(1, length / FULL_FADE));
    const faded = rough ? Math.min(5 + rough * 22, length * 0.3) : 0;
    for (let step = depth; faded && step > 0; step--) {
      const { head, tail } = splitEnd(points, faded / depth, isWhole);
      fades[step - 1] += draw(tail);
      points = head;
    }
    return points;
  };
  runs.forEach(({ points, isLooseStart, isLooseEnd }, index) => {
    let line = points;
    if (isLooseEnd) {
      line = finish(line, index * 2 + 1);
    }
    if (isLooseStart && line.length > 1) {
      line = finish(line.toReversed(), index * 2 + 2);
    }
    lines += draw(line);
  });
  return { lines, fades, hairs };
}
