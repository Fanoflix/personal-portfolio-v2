import type { Point } from "./drawings";
import { engravingsOf, type Mark } from "./engraving";
import { make } from "./svg";

interface Scrap {
  box: [left: number, top: number, right: number, bottom: number];
  body: string;
  lines?: string;
  marks?: string;
  isHot?: boolean;
  isVoid?: boolean;
}

export interface Scraps {
  color: string;
  pieces: Scrap[];
}

export interface Bit {
  x: number;
  y: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  isHot: boolean;
  isVoid: boolean;
  node: SVGGElement;
}

export interface Place {
  x: number;
  y: number;
  turn: number;
  pivot: Point;
  size?: number;
}

const line = (name: string, d?: string) =>
  d ? [make("path", { class: name, d })] : [];

const engraved = ({ path, width, opacity, isFilled }: Mark) =>
  make("path", {
    class: isFilled ? "hair" : "contour",
    style: `--width: ${width}px; --opacity: ${opacity.toFixed(3)}`,
    d: path,
  });

export function wreckOf(
  { color, pieces }: Scraps,
  marks: Mark[],
  ink = "",
): Bit[] {
  const boxes = pieces.map(({ box }) => box);
  const engravings = engravingsOf(
    pieces.map(({ body }) => body),
    [
      Math.min(...boxes.map(([left]) => left)),
      Math.min(...boxes.map(([, top]) => top)),
      Math.max(...boxes.map(([, , right]) => right)),
      Math.max(...boxes.map(([, , , bottom]) => bottom)),
    ],
    marks,
  );
  return pieces.map(({ box, body, lines, marks, isHot, isVoid }, index) => {
    const [left, top, right, bottom] = box;
    return {
      x: (left + right) / 2,
      y: (top + bottom) / 2,
      left,
      right,
      top,
      bottom,
      isHot: Boolean(isHot),
      isVoid: Boolean(isVoid),
      node: make(
        "g",
        {
          class: `scrap${isHot ? " hot" : ""}${isVoid ? " void" : ""}${ink ? " tinted" : ""}`,
          style: `${ink}; --mark: var(--${color}-mark, var(--${color})); --fill: var(--${color}-fill, var(--${color}-mark)); --gem: var(--${color}-gem, none)`,
        },
        [
          ...line("shell", body),
          ...(isHot ? [] : engravings[index].map(engraved)),
          ...line("edge", lines),
          ...line("mark", marks),
        ],
      ),
    };
  });
}

export function put(bit: Bit, place: Place | null) {
  const { node } = bit;
  node.style.display = place ? "" : "none";
  if (!place) {
    return;
  }
  const { x, y, turn, pivot, size = 1 } = place;
  const spot = new DOMMatrix()
    .translate(x + pivot[0], y + pivot[1])
    .rotate(turn)
    .scale(size)
    .translate(-pivot[0], -pivot[1]);
  node.setAttribute("transform", spot.toString());
}
