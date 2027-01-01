import { clamp, mix } from "../dom";
import { easeOut, expoOut } from "../motion";
import { type Blade, ribbon } from "./carve";
import type { Point } from "./drawings";

export interface Stroke extends Blade {
  letter: number;
}

export interface Row {
  index: number;
  strokes: Stroke[];
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const CUTS = [
  { from: 0.13, way: 1, slope: -0.055, before: 26, beyond: 96 },
  { from: 0.25, way: -1, slope: 0.03, before: 26, beyond: 70 },
];
const CUT_TIME = 0.16;
const TRAIL_TIME = 0.34;
const EDGE = 1.9;
const OPENS = 0.3;
const SLIDES = 0.4;
const GATHERS = 0.58;
const SLIP = 11;
const SPREAD = 0.24;
const HEAVY = 1.7;
const WHOLE = 0.12;

const within = (share: number, from: number, to: number) =>
  clamp((share - from) / (to - from), 0, 1);

function halvesOf(points: Point[], isOver: (point: Point) => boolean) {
  const halves: { from: number; to: number; isOver: boolean }[] = [];
  points.forEach((point, i) => {
    const side = isOver(point);
    const last = halves.at(-1);
    if (last?.isOver === side) {
      last.to = i + 1;
    } else {
      halves.push({ from: i, to: i + 1, isOver: side });
    }
  });
  return halves;
}

function sliced(stroke: Stroke, share: number, row: Row) {
  const { spine, over, under, width, letter } = stroke;
  const { left, right, top, bottom } = row;
  const { from, way, slope } = CUTS[row.index];
  const along = (letter - left) / (right - left);
  const since =
    share - from - CUT_TIME * mix(0.1, 0.6, way > 0 ? along : 1 - along);
  if (since <= 0) {
    return "";
  }
  const open = expoOut(since / OPENS);
  const slip = SLIP * (1 - expoOut(since / SLIDES));
  const apart = (letter - left) * SPREAD * (1 - expoOut(since / GATHERS));
  const cutAt = (x: number) =>
    (top + bottom) / 2 + (x - (left + right) / 2) * slope;
  const size = () => mix(HEAVY, 1, open);
  const placed = (points: Point[], aside: number) =>
    points.map(([x, y]): Point => {
      const cut = cutAt(x);
      return [x + apart + aside, cut + (y - cut) * open];
    });
  if (slip < WHOLE) {
    return ribbon(placed(spine, 0), stroke, size);
  }
  return halvesOf(spine, ([x, y]) => y < cutAt(x))
    .map(({ from: start, to, isOver }) =>
      ribbon(
        placed(spine.slice(start, to), isOver ? slip * way : -slip * way),
        { spine, width, over: over.slice(start), under: under.slice(start) },
        size,
      ),
    )
    .join("");
}

function blade({ index, left, right, top, bottom }: Row, share: number) {
  const { from, way, slope, before, beyond } = CUTS[index];
  const head = easeOut(within(share, from, from + CUT_TIME));
  const tail = easeOut(within(share, from + CUT_TIME * 0.4, from + TRAIL_TIME));
  if (!head || tail === 1) {
    return "";
  }
  const ends = [left - before, right + beyond];
  const [start, end] = way > 0 ? ends : ends.reverse();
  const at = (part: number, lift = 0) => {
    const x = mix(start, end, part);
    const y = (top + bottom) / 2 + (x - (left + right) / 2) * slope + lift;
    return `${x.toFixed(2)} ${y.toFixed(2)}`;
  };
  const thick = mix(tail, head, 0.72);
  const half = EDGE * (1 - tail * 0.6);
  return `M${at(tail)}L${at(thick, -half)}L${at(head)}L${at(thick, half)}Z`;
}

export const lettered = (row: Row, share: number) =>
  row.strokes.map((stroke) => sliced(stroke, share, row)).join("") +
  blade(row, share);

export const shadowOf = (share: number) => within(share, 0.4, 0.85);
