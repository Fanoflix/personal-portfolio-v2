import { clamp } from "../dom";
import type { Point } from "./drawings";

export interface Mark {
  path: string;
  width: number;
  opacity: number;
  isFilled?: boolean;
}

type Box = [left: number, top: number, right: number, bottom: number];

const DENSITY = 2;
const ROOM = 4;
const STEP = 1.5;
const NEAR = [1.5, 3];
const AROUND = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);
const FOOT = 25;
const SHADES = 5;
const WIDTH_STEP = 0.25;
const OPACITY_STEP = 0.125;
const NUMBER = /-?\d*\.?\d+/g;

const tagOf = (owner: number) => [
  owner + 1,
  ((owner + 1) * 37) % 256,
  ((owner + 1) * 91) % 256,
];

function ownersOf(bodies: string[], [left, top, right, bottom]: Box) {
  const width = Math.ceil((right - left + ROOM * 2) * DENSITY);
  const height = Math.ceil((bottom - top + ROOM * 2) * DENSITY);
  const canvas = Object.assign(document.createElement("canvas"), {
    width,
    height,
  });
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.scale(DENSITY, DENSITY);
  context.translate(ROOM - left, ROOM - top);
  bodies.forEach((body, owner) => {
    context.fillStyle = `rgb(${tagOf(owner).join(" ")})`;
    context.fill(new Path2D(body), "evenodd");
  });
  const { data } = context.getImageData(0, 0, width, height);
  return (x: number, y: number) => {
    const column = Math.floor((x - left + ROOM) * DENSITY);
    const row = Math.floor((y - top + ROOM) * DENSITY);
    if (column < 0 || row < 0 || column >= width || row >= height) {
      return -1;
    }
    const at = (row * width + column) * 4;
    const owner = data[at] - 1;
    const isClean =
      owner >= 0 && tagOf(owner).every((value, i) => value === data[at + i]);
    return isClean ? owner : -1;
  };
}

export function strokesOf(path: string): Point[][] {
  return path
    .split("M")
    .slice(1)
    .map((text) => {
      const values = text.match(NUMBER)!.map(Number);
      const isRelative = text.includes("l");
      const points: Point[] = [];
      for (let i = 0; i + 1 < values.length; i += 2) {
        const [x, y] = isRelative && i ? points.at(-1)! : [0, 0];
        points.push([x + values[i], y + values[i + 1]]);
      }
      return points;
    });
}

function stepped(points: Point[]) {
  return points.flatMap(([x, y], i): Point[] => {
    if (!i) {
      return [[x, y]];
    }
    const [fromX, fromY] = points[i - 1];
    const count = Math.ceil(Math.hypot(x - fromX, y - fromY) / STEP) || 1;
    return Array.from({ length: count }, (_, k) => {
      const share = (k + 1) / count;
      return [fromX + (x - fromX) * share, fromY + (y - fromY) * share];
    });
  });
}

export const write = (points: Point[]) =>
  `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}`;

const rounded = (value: number, step: number) =>
  Math.round(value / step) * step;

const shadeAt = (y: number) =>
  Math.ceil(clamp(-y / FOOT, 0, 1) * SHADES) / SHADES;

export function engravingsOf(bodies: string[], box: Box, marks: Mark[]) {
  const at = ownersOf(bodies, box);
  const ownerAt = ([x, y]: Point, last: number) => {
    const here = at(x, y);
    if (here >= 0) {
      return here;
    }
    const near = NEAR.flatMap((reach) =>
      AROUND.map((turn) =>
        at(x + Math.cos(turn) * reach, y + Math.sin(turn) * reach),
      ),
    ).filter((owner) => owner >= 0);
    return near.includes(last) ? last : (near[0] ?? last);
  };
  const engravings = bodies.map(() => new Map<string, Mark>());
  const engrave = (owner: number, mark: Mark, path: string, y: number) => {
    const { isFilled } = mark;
    const width = rounded(mark.width, WIDTH_STEP);
    const opacity = rounded(
      Math.min(1, mark.opacity) * shadeAt(y),
      OPACITY_STEP,
    );
    if (owner < 0 || !opacity) {
      return;
    }
    const key = `${width} ${opacity} ${isFilled}`;
    const own = engravings[owner];
    const found = own.get(key);
    if (found) {
      found.path += path;
    } else {
      own.set(key, { path, width, opacity, isFilled });
    }
  };
  marks.forEach((mark) => {
    if (mark.isFilled) {
      const hairs = mark.path.split("M").slice(1);
      hairs.forEach((hair) => {
        const [x, y] = hair.match(NUMBER)!.slice(0, 2).map(Number);
        engrave(ownerAt([x, y], -1), mark, `M${hair}`, y);
      });
      return;
    }
    strokesOf(mark.path).forEach((stroke) => {
      let owner = -1;
      let run: Point[] = [];
      const flush = () => {
        if (run.length > 1) {
          engrave(owner, mark, write(run), run[run.length >> 1][1]);
        }
      };
      stepped(stroke).forEach((point) => {
        const next = ownerAt(point, owner);
        run.push(point);
        if (next !== owner && owner >= 0) {
          flush();
          run = [point];
        }
        owner = next;
      });
      flush();
    });
  });
  return engravings.map((own) => [...own.values()]);
}
