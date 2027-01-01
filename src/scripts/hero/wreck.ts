import type { Point } from "./drawings";
import { engravingsOf, type Mark } from "./engraving";
import { make } from "./svg";

export interface Scrap {
  stand: number;
  isLeft?: boolean;
  box: [left: number, top: number, right: number, bottom: number];
  body: string;
  lines?: string;
  marks?: string;
  isHot?: boolean;
  isVoid?: boolean;
}

export interface Scraps {
  color: string;
  cut?: number;
  pieces: Scrap[];
}

export interface Stand {
  isLeft: boolean;
  left: number;
  right: number;
  top: number;
  bottom: number;
  x: number;
  foot: number;
}

export interface Bit {
  x: number;
  y: number;
  isVoid: boolean;
  stand: Stand;
  node: SVGGElement;
}

const GROUNDED = 14;

function standOf(pieces: Scrap[]): Stand {
  const isLeft = Boolean(pieces[0].isLeft);
  const reach = (boxes: Scrap["box"][]) => ({
    left: Math.min(...boxes.map(([left]) => left)),
    right: Math.max(...boxes.map(([, , right]) => right)),
  });
  const boxes = pieces.map(({ box }) => box);
  const low = boxes.filter(([, , , bottom]) => bottom > -GROUNDED);
  const { left, right } = reach(boxes);
  const feet = reach(low.length ? low : boxes);
  return {
    isLeft,
    left,
    right,
    top: Math.min(...boxes.map(([, top]) => top)),
    bottom: Math.max(...boxes.map(([, , , bottom]) => bottom)),
    x: (left + right) / 2,
    foot: isLeft ? feet.left : feet.right,
  };
}

export const turnAbout = (
  [x, y]: Point,
  turn: number,
  [aside, down]: Point,
  size = 1,
) =>
  new DOMMatrix()
    .translate(x + aside, y + down)
    .rotate(turn)
    .scale(size)
    .translate(-x, -y);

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
  const keyOf = ({ stand, isLeft, isVoid }: Scrap) =>
    `${stand} ${isLeft} ${isVoid}`;
  const stands = new Map(
    pieces.map((piece) => [
      keyOf(piece),
      standOf(pieces.filter((other) => keyOf(other) === keyOf(piece))),
    ]),
  );
  return pieces.map((piece, index) => {
    const { box, body, lines, marks, isHot, isVoid } = piece;
    const [left, top, right, bottom] = box;
    return {
      x: (left + right) / 2,
      y: (top + bottom) / 2,
      isVoid: Boolean(isVoid),
      stand: stands.get(keyOf(piece))!,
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

export function put({ node }: Bit, place: DOMMatrix | null) {
  node.style.display = place ? "" : "none";
  if (place) {
    node.setAttribute("transform", place.toString());
  }
}
