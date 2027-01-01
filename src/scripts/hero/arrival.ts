import { clamp, isTouch, mix } from "../dom";
import { expoOut, smooth } from "../motion";
import type { Point } from "./drawings";
import { chance } from "./fray";
import { giving } from "./ground";
import type { Layer } from "./layer";
import type { Look } from "./look";

const ABOVE = 24;
export const IMPACT_TIME = 860;
const TRAIL_GAP = 7;
const QUIVER_TURNS = 12;
const RIGHTS_ITSELF = 0.055;
const TRAILS = 6;
const TRAIL_LAG = [25, 90];
const TRAIL_STEP = 8;
const TRAIL_RUN = 6;
const TRAIL_GAPS = 0.34;
const TRAIL_SWAY = 2;
const TRAIL_JITTER = 3.4;
const QUIVER_CALMS = 0.12;
const RUBBLE = isTouch ? 11 : 22;
const RUBBLE_SEED = 5;
const GRAVITY = 1500;
const BURSTS = 0.1;
const BURIED = 4;
const CLEAR = 3;

const spot = ([x, y]: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`;

export const paceOf = ({ hitSpeed }: Look) => hitSpeed / 100;

export const landingTime = (look: Look) => look.fadeTime / paceOf(look);

export const arrivalTime = (look: Look) =>
  landingTime(look) +
  Math.max(look.holdTime + look.gleamTime, IMPACT_TIME / paceOf(look));

const degrees = (slope: number) => (Math.atan(slope) * 180) / Math.PI;

interface Path {
  slope: number;
  tilt: number;
  offset: (ago: number) => number;
}

function topAt(outline: Point[], high: number, x: number) {
  const tops = outline
    .slice(1)
    .flatMap(([right, y], i) =>
      Math.min(right, outline[i][0]) <= x && Math.max(right, outline[i][0]) >= x
        ? [Math.min(y, outline[i][1])]
        : [],
    );
  return Math.min(-high * 0.3, ...tops) - TRAIL_GAP;
}

function trails(layer: Layer, path: Path, look: Look) {
  const { slope, tilt, offset } = path;
  const { outline, high } = layer.drawing!;
  const { footing } = layer;
  const from = Math.min(...outline.map(([x]) => x));
  const to = Math.max(...outline.map(([x]) => x));
  const cos = Math.cos((tilt * Math.PI) / 180);
  const sin = Math.sin((tilt * Math.PI) / 180);
  const count = Math.round((TRAILS * look.tails) / 100);
  return Array.from({ length: count }, (_, i) => {
    const pick = (salt: number) => chance(i * 5.3 + salt);
    const x = mix(from, to, (i + 0.1 + pick(0.4) * 0.8) / count);
    const top = topAt(outline, high, x);
    const footX = footing + (x - footing) * cos - top * sin;
    const footY = (x - footing) * sin + top * cos;
    const end = offset(mix(TRAIL_LAG[0], TRAIL_LAG[1], pick(0.9)));
    const first = Math.ceil((offset(0) + pick(0.2) * 40) / TRAIL_STEP);
    const last = Math.floor(end / TRAIL_STEP);
    const runs: Point[][] = [[]];
    for (let k = first; k <= last; k++) {
      if (pick(Math.floor(k / TRAIL_RUN) * 0.37 + 2) < TRAIL_GAPS) {
        runs.push([]);
        continue;
      }
      const sway = Math.sin(k * 0.34 + i * 2.1) * TRAIL_SWAY;
      const off = sway + (pick(k * 0.71 + 7) - 0.5) * TRAIL_JITTER;
      const up = k * TRAIL_STEP;
      runs.at(-1)!.push([footX + slope * up + off, footY - up + off * slope]);
    }
    return runs
      .filter((run) => run.length > 1)
      .map((run) => `M${[...run, ...run.toReversed()].map(spot).join("L")}`)
      .join("");
  }).join("");
}

function rubble(since: number, layer: Layer, look: Look) {
  const { rubble, hitForce, dent, dentWide } = look;
  const [left, right] = layer.feet;
  const count = Math.round((RUBBLE * rubble * hitForce) / 1e4);
  const thrown = expoOut(since / BURSTS) * Math.sqrt(hitForce / 100);
  return Array.from({ length: count }, (_, i) => {
    const pick = (salt: number) => chance(RUBBLE_SEED + i + salt);
    const way = i % 2 ? 1 : -1;
    const speed = mix(150, 470, pick(0.1) ** 1.4);
    const out = pick(0.2);
    const aside = mix(24, 250, out);
    const from = out * dentWide + aside * since + mix(4, 46, out) * thrown;
    const ground = BURIED - dent * smooth(out * 1.4);
    const lift = mix(8, 62, pick(0.7) ** 1.5) * thrown;
    const y = ground - lift - speed * since + (GRAVITY / 2) * since ** 2;
    const edge =
      way > 0 ? right + CLEAR - layer.drawing!.lean * y : left - CLEAR;
    const x = edge + way * from;
    if (y > 8) {
      return "";
    }
    const size = mix(1.4, 6.5, pick(0.3) ** 2.2);
    const sides = 3 + Math.floor(pick(0.4) * 3);
    const turn = pick(0.5) * 6 + way * mix(3, 14, pick(0.6)) * since;
    const corners = Array.from({ length: sides }, (_, side): Point => {
      const angle = turn + ((side + pick(side) * 0.6) / sides) * Math.PI * 2;
      const far = size * mix(0.65, 1.25, pick(side + 0.7));
      return [x + Math.cos(angle) * far, y + Math.sin(angle) * far];
    });
    return `M${corners.map(spot).join("L")}Z`;
  }).join("");
}

export function arrive(
  layer: Layer,
  since: number,
  look: Look,
  gap: number,
  slope = layer.drawing!.lean,
) {
  const { figure } = layer;
  figure.style.visibility = since > 0 ? "" : "hidden";
  layer.seen = since > 0 ? 1 : 0;
  if (since <= 0) {
    layer.light(0);
    return;
  }
  const { fadeTime, holdTime, gleamTime, dent, quiver } = look;
  const { base, scale, drawing } = layer;
  const high = base / scale + ABOVE;
  const fallen = (at: number) =>
    fadeTime > 0 ? clamp(at / fadeTime, 0, 1) ** 2 : 1;
  const offset = (ago: number) => high * (1 - fallen(since - ago));
  const after = since - fadeTime;
  const beat = Math.max(0, after) / 1000;
  const up = offset(0);
  const tilt = degrees(slope) - degrees(drawing!.lean);
  const pose = {
    x: slope * up,
    y: dent * (giving(beat) - 1) - up,
    turn:
      tilt * Math.exp(-beat / RIGHTS_ITSELF) +
      quiver *
        Math.exp(-beat / QUIVER_CALMS) *
        Math.sin(beat * QUIVER_TURNS * Math.PI * 2),
  };
  layer.pose(pose, gap);
  layer.light(gleamTime > 0 ? clamp((after - holdTime) / gleamTime, 0, 1) : 1);
  const path = { slope, tilt, offset };
  const tails = trails(layer, path, look);
  layer.scatter(tails + (after > 0 ? rubble(beat, layer, look) : ""));
}
