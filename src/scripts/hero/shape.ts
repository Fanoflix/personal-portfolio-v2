import { mix } from "../dom";
import { expoOut } from "../motion";
import type { Point } from "./drawings";

const COUNT = 900;
const STAGGER = 0.3;
const SHARP_TURN = 0.35;

const isSharp = (a: Point, b: Point, c: Point) => {
  const turn =
    Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
  return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) > SHARP_TURN;
};

export function spread(points: Point[]) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i];
    const [fromX, fromY] = points[i - 1];
    lengths.push(lengths[i - 1] + Math.hypot(x - fromX, y - fromY));
  }
  const total = lengths.at(-1)!;
  const spaced = new Float32Array(COUNT * 2);
  for (let i = 0, k = 1; i < COUNT; i++) {
    const at = (total * i) / (COUNT - 1);
    while (k < lengths.length - 1 && lengths[k] < at) {
      k++;
    }
    const share = (at - lengths[k - 1]) / (lengths[k] - lengths[k - 1] || 1);
    spaced[i * 2] = mix(points[k - 1][0], points[k][0], share);
    spaced[i * 2 + 1] = mix(points[k - 1][1], points[k][1], share);
  }
  for (let i = 1; i < points.length - 1; i++) {
    if (isSharp(points[i - 1], points[i], points[i + 1])) {
      const slot = Math.round((lengths[i] / total) * (COUNT - 1));
      spaced.set(points[i], slot * 2);
    }
  }
  return spaced;
}

export function between(from: Float32Array, to: Float32Array, share: number) {
  return to.map((value, i) => {
    const delay = (i / to.length) * STAGGER;
    return mix(
      from[i],
      value,
      expoOut(Math.max(0, share * (1 + STAGGER) - delay)),
    );
  });
}

export function pathOf(points: Float32Array) {
  const steps: string[] = [];
  for (let i = 0; i < points.length; i += 2) {
    steps.push(`${points[i].toFixed(2)} ${points[i + 1].toFixed(2)}`);
  }
  return `M${steps.join("L")}`;
}
