import { clamp, mix } from "../dom";
import type { Point } from "./drawings";
import { chance } from "./fray";
import { giving } from "./ground";
import type { Layer } from "./layer";
import type { Look } from "./look";

const ABOVE = 24;
export const IMPACT_TIME = 860;
const TRAILS = 11;
const TRAIL_GAP = 7;
const TRAIL_LAG = [50, 150];
const QUIVER_TURNS = 12;
const QUIVER_CALMS = 0.12;
const RUBBLE = 22;
const RUBBLE_SEED = 5;
const GRAVITY = 1500;

const spot = ([x, y]: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`;

export const paceOf = ({ hitSpeed }: Look) => hitSpeed / 100;

export const landingTime = (look: Look) => look.fadeTime / paceOf(look);

export const arrivalTime = (look: Look) =>
  landingTime(look) +
  Math.max(look.holdTime + look.gleamTime, IMPACT_TIME / paceOf(look));

function trails(layer: Layer, offset: (ago: number) => number) {
  const { outline, lean, high } = layer.drawing!;
  const from = Math.min(...outline.map(([x]) => x));
  const to = Math.max(...outline.map(([x]) => x));
  return Array.from({ length: TRAILS }, (_, i) => {
    const x = mix(from, to, (i + chance(i + 0.4) * 0.8) / TRAILS);
    const tops = outline
      .slice(1)
      .flatMap(([right, y], j) =>
        Math.min(right, outline[j][0]) <= x &&
        Math.max(right, outline[j][0]) >= x
          ? [Math.min(y, outline[j][1])]
          : [],
      );
    const top = Math.min(-high * 0.3, ...tops) - TRAIL_GAP;
    const start = offset(0);
    const end = offset(mix(TRAIL_LAG[0], TRAIL_LAG[1], chance(i + 0.9)));
    if (end - start < 2) {
      return "";
    }
    const at = (up: number): Point => [x + lean * up, top - up];
    return `M${spot(at(start))}L${spot(at(end))}`;
  }).join("");
}

function rubble(since: number, layer: Layer, look: Look) {
  const { rubble, hitForce, dent } = look;
  const [left, right] = layer.feet;
  const count = Math.round((RUBBLE * rubble * hitForce) / 1e4);
  return Array.from({ length: count }, (_, i) => {
    const pick = (salt: number) => chance(RUBBLE_SEED + i + salt);
    const way = i % 2 ? 1 : -1;
    const speed = mix(150, 470, pick(0.1) ** 1.4);
    const aside = mix(24, 250, pick(0.2)) * way;
    const x = (way > 0 ? right : left) + aside * since;
    const y = -dent + 3 - speed * since + (GRAVITY / 2) * since ** 2;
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

export function arrive(layer: Layer, since: number, look: Look, gap: number) {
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
  const pose = {
    x: drawing!.lean * up,
    y: dent * (giving(beat) - 1) - up,
    turn:
      quiver *
      Math.exp(-beat / QUIVER_CALMS) *
      Math.sin(beat * QUIVER_TURNS * Math.PI * 2),
  };
  layer.pose(pose, gap);
  layer.light(gleamTime > 0 ? clamp((after - holdTime) / gleamTime, 0, 1) : 1);
  layer.scatter(
    trails(layer, offset) + (after > 0 ? rubble(beat, layer, look) : ""),
  );
}
