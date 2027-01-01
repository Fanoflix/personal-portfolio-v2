import { mix } from "../dom";
import type { Point } from "./drawings";
import type { Run } from "./fray";

export const KNOTS = 8;
const MOST = 420;

export interface Line {
  knots: Float32Array;
  x: number;
  y: number;
  length: number;
  opacity: number;
}

interface Stroke {
  runs: Pick<Run, "points">[];
  opacity: number;
}

function lineOf(points: Point[], opacity: number): Line {
  const at = [0];
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i];
    const [fromX, fromY] = points[i - 1];
    at.push(at[i - 1] + Math.hypot(x - fromX, y - fromY));
  }
  const length = at.at(-1)!;
  const knots = new Float32Array(KNOTS * 2);
  let x = 0;
  let y = 0;
  for (let i = 0, k = 1; i < KNOTS; i++) {
    const wanted = (length * i) / (KNOTS - 1);
    while (k < at.length - 1 && at[k] < wanted) {
      k++;
    }
    const share = (wanted - at[k - 1]) / (at[k] - at[k - 1] || 1);
    knots[i * 2] = mix(points[k - 1][0], points[k][0], share);
    knots[i * 2 + 1] = mix(points[k - 1][1], points[k][1], share);
    x += knots[i * 2] / KNOTS;
    y += knots[i * 2 + 1] / KNOTS;
  }
  return { knots, x, y, length, opacity };
}

export const linesOf = (strokes: Stroke[]) =>
  strokes
    .flatMap(({ runs, opacity }) =>
      runs
        .filter(({ points }) => points.length > 1)
        .map(({ points }) => lineOf(points, opacity)),
    )
    .sort((a, b) => b.length - a.length)
    .slice(0, MOST);
