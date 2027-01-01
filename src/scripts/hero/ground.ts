import { clamp, mix } from "../dom";
import type { Point } from "./drawings";
import { chance, hair } from "./fray";

export interface Ground {
  x: number;
  share: number;
  deep: number;
  wide: number;
  foot: number;
  hard: number;
  swell: number;
  since: number;
  force: number;
}

const SLABS: Record<"left" | "right", Point[]> = {
  left: [
    [0, 1],
    [0.46, 0.56],
    [0.62, -0.02],
    [1.12, 0.14],
    [1.4, -0.56],
    [2.6, 0],
  ],
  right: [
    [0, 1],
    [0.3, 0.74],
    [0.5, 0.1],
    [0.9, 0.24],
    [1.16, -0.5],
    [2.2, 0],
  ],
};
const LIP = 1.5;
const RATE = 1150;
const CREST = 34;
const CREST_TURN = 2.2;
const CALMS = 0.26;
const HEART = 40;
const GIVES = 0.018;
const REBOUND = 0.05;
const REBOUND_SIZE = 0.7;

export const LEVEL: Ground = {
  x: 0,
  share: 0,
  deep: 0,
  wide: 1,
  foot: 0,
  hard: 0,
  swell: 0,
  since: -1,
  force: 1,
};

const slabs = (name: string, points: Point[]) =>
  `const vec2 ${name}[${points.length}] = vec2[${points.length}](${points
    .map((point) => `vec2(${point.map((value) => value.toFixed(3)).join()})`)
    .join()});`;

export const GROUND = `
${slabs("LEFT", SLABS.left)}
${slabs("RIGHT", SLABS.right)}
uniform vec4 dent;
uniform vec3 swell;
float waveAt(float x) { return (abs(x - dent.x) - dent.w * ${RATE}.) / ${CREST}.; }
float broken(float near, bool isRight) {
  for (int i = 1; i < ${SLABS.left.length}; i++) {
    vec2 from = isRight ? RIGHT[i - 1] : LEFT[i - 1], to = isRight ? RIGHT[i] : LEFT[i];
    if (near <= to.x) return mix(from.y, to.y, (near - from.x) / (to.x - from.x));
  }
  return 0.;
}
float ground(float x) {
  float far = abs(x - dent.x), near = max(far - swell.y, 0.) / dent.z;
  float deep = dent.y * mix((1. - ${LIP} * near * near) * exp(-near * near), broken(near, x > dent.x), swell.z);
  if (dent.w < 0.) return deep;
  float crest = waveAt(x);
  return deep - swell.x * exp(-crest * crest) * cos(crest * ${CREST_TURN}) * exp(-dent.w / ${CALMS}) * smoothstep(0., ${HEART}., far);
}
vec2 levelled(vec2 p, float base) {
  return vec2(p.x, p.y - ground(p.x) * exp(-max(base - p.y, 0.) / 60.));
}`;

export const groundUniforms = ({
  x,
  share,
  deep,
  wide,
  foot,
  hard,
  swell,
  since,
  force,
}: Ground) => ({
  dent: [x, deep * share, wide, since],
  swell: [swell * force, foot, hard],
});

const SPARE = 4;

export const lowestOf = ({ deep, swell, force }: Ground, base: number) =>
  base + deep + swell * force + SPARE;

export const isFlat = ({ share, since }: Ground) => !share && since < 0;

function brokenAt(near: number, points: Point[]) {
  const next = points.findIndex(([x]) => near <= x);
  if (next < 1) {
    return next ? 0 : points[0][1];
  }
  const [from, to] = points.slice(next - 1, next + 1);
  return mix(from[1], to[1], (near - from[0]) / (to[0] - from[0]));
}

export function groundAt(x: number, ground: Ground) {
  if (isFlat(ground)) {
    return 0;
  }
  const { share, deep, wide, foot, hard, swell, since } = ground;
  const far = Math.abs(x - ground.x);
  const near = Math.max(far - foot, 0) / wide;
  const bowl = (1 - LIP * near ** 2) * Math.exp(-(near ** 2));
  const slab = brokenAt(near, x > ground.x ? SLABS.right : SLABS.left);
  const dent = deep * share * mix(bowl, slab, hard);
  if (since < 0) {
    return dent;
  }
  const crest = (far - since * RATE) / CREST;
  const heart = Math.min(1, far / HEART);
  const wave =
    Math.exp(-(crest ** 2)) *
    Math.cos(crest * CREST_TURN) *
    Math.exp(-since / CALMS) *
    (heart * heart * (3 - 2 * heart));
  return dent - swell * ground.force * wave;
}

export function cornersOf(ground: Ground): Point[][] {
  if (isFlat(ground)) {
    return [];
  }
  const { x, foot, wide } = ground;
  return [SLABS.left, SLABS.right].map((points, side) =>
    points.map(([near]) => {
      const across = x + (side * 2 - 1) * (foot + near * wide);
      return [across, groundAt(across, ground)];
    }),
  );
}

const MISSING = 0.36;
const LONGEST = 17;

export function hairsAt(
  points: Point[],
  size: number,
  width: number,
  salt = 0,
) {
  const loose = (from: Point, to: Point, seed: number) =>
    chance(seed) < MISSING
      ? ""
      : hair(
          [from, to],
          size * (3 + chance(seed + 0.3) ** 1.3 * LONGEST),
          width,
          seed,
        );
  return points
    .slice(1, -1)
    .map((corner, i) => {
      const seed = salt + i * 3;
      return (
        loose(points[i], corner, seed + 1) +
        loose(points[i + 2], corner, seed + 2)
      );
    })
    .join("");
}

export function looseEnds(
  ground: Ground,
  base: number,
  share: number,
  width: number,
) {
  const size = share * clamp(ground.share, 0, 1) * (ground.wide / 34);
  if (size < 0.02) {
    return "";
  }
  return cornersOf(ground)
    .map((corners, side) =>
      hairsAt(
        corners.map(([x, y]) => [x, base + y]),
        size,
        width,
        side * 40,
      ),
    )
    .join("");
}

export function giving(since: number) {
  if (since <= 0) {
    return 0;
  }
  const back = since / REBOUND;
  return (
    1 - Math.exp(-since / GIVES) + REBOUND_SIZE * back * Math.exp(1 - back)
  );
}
