import { $$, clamp, isTouch } from "../dom";
import { chance } from "./fray";
import type { Layer } from "./layer";
import { KNOTS, type Line } from "./lines";

const DASH = 64;
const FRONT_STEP = 7;
export const FRONT_JAG = 22;
const FALL = 0.55;
export const FLOOR = 60;
const SMOKE = { shift: 150, blur: 7, rise: 46 };
const TEAR = 300;
const SMOKE_NAME = isTouch ? "haze" : "smoke";

type Span = [from: number, to: number];
type Effect = (layer: Layer, isLeaving: boolean) => void;

interface Change {
  leave: Span;
  enter: Span;
  effect: Effect;
  ease?: (share: number) => number;
}

const filterPart = (layer: Layer, name: string) =>
  $$<SVGElement>(`#${name}-${layer.slot} .amount`);

const dive: Effect = (layer) =>
  layer.sinkBy(layer.drawing!.high * layer.scale * 1.06 * (1 - layer.seen));

export function smokeOver(layer: Layer, art: SVGElement, lift: number) {
  const gone = 1 - layer.seen;
  const parts = filterPart(layer, SMOKE_NAME);
  parts.at(-1)!.setAttribute("stdDeviation", `${SMOKE.blur * gone}`);
  if (!isTouch) {
    parts[0].setAttribute("scale", `${SMOKE.shift * gone}`);
  }
  const rise = SMOKE.rise * gone * lift;
  art.setAttribute("transform", `translate(0 ${rise})`);
  art.setAttribute("filter", `url(#${SMOKE_NAME}-${layer.slot})`);
  art.style.opacity = `${layer.seen ** 1.3}`;
}

const smoke: Effect = (layer, isLeaving) =>
  smokeOver(layer, layer.art, isLeaving ? -1 : 0.5);

const tear: Effect = (layer) => {
  const gone = 1 - layer.seen;
  const [shift] = filterPart(layer, "tear");
  shift.setAttribute("scale", `${TEAR * gone}`);
  layer.art.setAttribute("filter", `url(#tear-${layer.slot})`);
  layer.art.style.opacity = `${Math.min(1, layer.seen * 1.6)}`;
};

export const tallOf = (layer: Layer) => layer.drawing!.high + FRONT_JAG * 2;

export function cutAt(layer: Layer, front: number, art: SVGElement) {
  const { middle, width } = layer.drawing!;
  const start = middle - width / 2 - FLOOR;
  const count = Math.ceil((width + FLOOR * 2) / FRONT_STEP);
  const edge = Array.from({ length: count + 1 }, (_, i) => {
    const jag = (chance(i * 1.7) - 0.5) * FRONT_JAG * 1.4;
    return `${(start + i * FRONT_STEP).toFixed(1)} ${(front + jag).toFixed(1)}`;
  });
  const end = start + count * FRONT_STEP;
  const floor = tallOf(layer) + FLOOR;
  layer.front.setAttribute(
    "d",
    `M${edge.join("L")}L${end} ${floor}L${start} ${floor}Z`,
  );
  art.setAttribute("clip-path", `url(#front-${layer.slot})`);
}

type Flight = (
  line: Line,
  index: number,
  gone: number,
) => [x: number, y: number, turn: number];

export function scatter(
  layer: Layer,
  lines: Line[],
  front: number,
  span: number,
  flight: Flight,
) {
  let shards = "";
  lines.forEach((line, index) => {
    const gone = (front - line.y) / span;
    if (gone <= 0 || gone >= 1) {
      return;
    }
    const { knots, x, y } = line;
    const [aside, drop, turn] = flight(line, index, gone);
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    for (let i = 0; i < KNOTS; i++) {
      const across = knots[i * 2] - x;
      const down = knots[i * 2 + 1] - y;
      const left = x + aside + across * cos - down * sin;
      const top = y + drop + across * sin + down * cos;
      shards += `${i ? "L" : "M"}${left.toFixed(1)} ${top.toFixed(1)}`;
    }
  });
  layer.shards.setAttribute("d", shards);
}

const crumble: Effect = (layer) => {
  const tall = tallOf(layer);
  const front = tall * (FALL - layer.seen * (1 + FALL));
  cutAt(layer, front, layer.art);
  scatter(
    layer,
    layer.drawing!.lines,
    front,
    tall * FALL,
    ({ y }, index, gone) => [
      (chance(index + 0.6) - 0.5) * 70 * gone,
      gone ** 1.7 * (FLOOR - y),
      (chance(index + 0.3) - 0.5) * 3.4 * gone,
    ],
  );
};

const fade: Effect = (layer) => {
  layer.art.style.opacity = `${layer.seen}`;
};

const outline: Effect = (layer, isLeaving) => {
  layer.art.style.opacity = isLeaving ? "0" : `${Math.min(1, layer.seen * 2)}`;
  const length = (DASH * layer.seen).toFixed(1);
  const gap = (DASH * (1 - layer.seen) + 0.1).toFixed(1);
  layer.drawing!.strokes.forEach((stroke) =>
    stroke.setAttribute("stroke-dasharray", `${length} ${gap}`),
  );
};

const steady = (share: number) => 1 - (1 - share) ** 1.5;

export const CHANGES: Record<string, Change> = {
  threads: { leave: [0, 0.3], enter: [0.5, 1], effect: fade },
  crumble: { leave: [0, 0.8], enter: [0.2, 1], effect: crumble, ease: steady },
  dive: { leave: [0, 0.6], enter: [0.22, 1], effect: dive },
  smoke: { leave: [0, 0.8], enter: [0.15, 1], effect: smoke },
  tear: { leave: [0, 0.55], enter: [0.2, 1], effect: tear },
  outline: { leave: [0, 0.01], enter: [0, 1], effect: outline },
};

export const within = (share: number, [from, to]: Span) =>
  clamp((share - from) / (to - from), 0, 1);
