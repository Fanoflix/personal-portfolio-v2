import { clamp } from "../dom";
import { expoOut, smooth } from "../motion";
import { arrive, IMPACT_TIME } from "./arrival";
import { slashOf } from "./burst";
import type { Point } from "./drawings";
import { chance } from "./fray";
import type { Ground } from "./ground";
import type { Layer } from "./layer";
import type { Look } from "./look";
import type { Blade } from "./slice";
import { type Bit, type Stand, turnAbout } from "./wreck";

interface Blow {
  blade: Blade;
  bits: Bit[];
  slope?: number;
  waits: number;
}

export interface Scene {
  sword: Layer;
  drawing: Layer;
  ground: Ground;
  look: Look;
}

const RUNES_TAKE = 180;
const NAME_TAKES = 560;
const GLOW_FADES = 180;
const JOLT = 85;
const OPENS = 26;
const OPENS_NEAR = 130;
const SHOCK_SPEED = 3.5;
const SINK_TIME = 0.28;
const PUSH = 80;
const TIPS = 88;
const TIP_TIME = 0.25;
const STEADY = 1.5;
const LEAST_TIP = 0.4;
const ARM = 60;
const UNDER = 10;
const CRACKS = 0.03;
const LOOSENS = 0.05;
const SLIPS = [1.4, 5];
const ROCKS = [1.5, 7];
const CLOSES = 150;
const SWIRL = 150;
const UPRIGHT = 0.1;
const CLIMBS = 35;
const RUNS = 7;
const KNOCKS = 130;
const KNOCK_TIME = 0.08;
const REACHES = 1.25;

const sinkTime = ({ breakFall }: Look) => SINK_TIME / (breakFall / 100);

const tipOf = ({ left, right, top }: Stand, { breakTip }: Look) =>
  (TIPS * clamp(-top / (right - left) / STEADY, LEAST_TIP, 1) * breakTip) / 100;

const pivotOf = ({ foot, x, bottom }: Stand): Point => [
  clamp(foot, x - ARM, x + ARM),
  Math.min(0, bottom),
];

const sinksOf = ({ left, right, top, bottom }: Stand) =>
  Math.hypot(right - left, bottom - top) + UNDER - bottom;

const gapTo = (
  { isLeft, left, right, top, bottom }: Stand,
  { x, slope }: Blade,
) => {
  const edge = x - ((top + bottom) / 2) * slope;
  return Math.max(0, isLeft ? edge - right : left - edge);
};

const waitOf = (stand: Stand, { blade, waits }: Blow, { breakGap }: Look) =>
  waits + (gapTo(stand, blade) / SHOCK_SPEED) * (breakGap / 100);

export function bladeFor(
  { drawing, shift, scale }: Layer,
  ground: Ground,
  { cut, slant }: Look,
): Blade {
  if (cut === "shock") {
    return { x: drawing!.cut ?? drawing!.middle, slope: UPRIGHT };
  }
  const slope = Math.tan((slant * Math.PI) / 180);
  return { x: (ground.x + slope * ground.deep - shift) / scale, slope };
}

export function blowOf({ drawing, ground, look }: Scene): Blow {
  const blade = bladeFor(drawing, ground, look);
  const bits = drawing.drawing!.wreck(blade);
  if (look.cut !== "shock") {
    return { blade, bits, slope: blade.slope, waits: 0 };
  }
  const far = drawing.shift + blade.x * drawing.scale - ground.x;
  return { blade, bits, waits: Math.abs(far) / RUNS + CLIMBS };
}

export const smashTime = (blow: Blow, look: Look) =>
  look.fadeTime +
  Math.max(
    IMPACT_TIME,
    look.nameBack + NAME_TAKES,
    look.runesBack + RUNES_TAKE,
    ...blow.bits.map(
      ({ stand }) => waitOf(stand, blow, look) + sinkTime(look) * 1000,
    ),
  );

function topple(stand: Stand, since: number, blow: Blow, look: Look) {
  const time = Math.max(0, since - waitOf(stand, blow, look)) / 1000;
  const sunk = time / sinkTime(look);
  if (sunk >= 1) {
    return null;
  }
  const { slope } = blow.blade;
  const way = stand.isLeft ? -1 : 1;
  const jolt = expoOut((time * 1000) / JOLT);
  const tipped = clamp((time * look.breakFall) / 100 / TIP_TIME, 0, 1) ** 1.25;
  const opened =
    (OPENS *
      Math.exp(-gapTo(stand, blow.blade) / OPENS_NEAR) *
      jolt *
      look.breakCut) /
    100;
  const thrown = (PUSH * tipped * look.breakPush) / 100;
  const knocked =
    blow.slope && stand.isLeft
      ? KNOCKS * (1 - Math.exp(-time / KNOCK_TIME))
      : 0;
  const long = Math.hypot(1, slope);
  const place = turnAbout(pivotOf(stand), way * tipOf(stand, look) * tipped, [
    way * (opened / long + thrown + knocked),
    sinksOf(stand) * sunk ** 2 - (stand.isLeft ? (opened * slope) / long : 0),
  ]);
  return { place, jolt, tipped };
}

function crack(
  { x, y, stand }: Bit,
  index: number,
  jolt: number,
  tipped: number,
  look: Look,
) {
  const aside = (salt: number) => chance(index * 1.3 + salt) * 2 - 1;
  const wide = look.breakApart / 100;
  const spread = (CRACKS * jolt + LOOSENS * tipped) * wide;
  const slip = (SLIPS[0] * jolt + SLIPS[1] * tipped) * wide;
  const rock = (ROCKS[0] * jolt + ROCKS[1] * tipped) * wide;
  return turnAbout([x, y], rock * aside(0.2), [
    (x - stand.x) * spread + slip * aside(0.4),
    (y - stand.bottom) * spread + slip * aside(0.8),
  ]);
}

function swallow({ x, y }: Bit, since: number, { breakFall }: Look) {
  const closed = (Math.max(0, since) * breakFall) / 100 / CLOSES;
  return closed < 1
    ? turnAbout([x, y], SWIRL * closed, [0, 0], (1 - closed) ** 2)
    : null;
}

function fall(layer: Layer, since: number, blow: Blow, look: Look) {
  if (since <= 0) {
    return;
  }
  layer.seen = 1 - smooth((since - blow.waits) / GLOW_FADES);
  layer.break(blow.bits, (bit, index) => {
    if (bit.isVoid) {
      return swallow(bit, since - blow.waits, look);
    }
    const toppled = topple(bit.stand, since, blow, look);
    return (
      toppled &&
      toppled.place.multiply(
        crack(bit, index, toppled.jolt, toppled.tipped, look),
      )
    );
  });
}

function streakOf(
  { drawing }: Scene,
  { blade, slope, waits }: Blow,
  since: number,
) {
  const { shift, scale, base } = drawing;
  const { high } = drawing.drawing!;
  const foot: Point = [shift + blade.x * scale, base];
  return slope === undefined
    ? slashOf(since - waits + CLIMBS, CLIMBS, foot, blade.slope, high * scale)
    : slashOf(since, 0, foot, slope, high * scale * REACHES);
}

export function smash(scene: Scene, blow: Blow, at: number, gap: number) {
  const { sword, drawing, look } = scene;
  const { fadeTime, nameBack, runesBack } = look;
  const timed = { ...look, holdTime: runesBack, gleamTime: RUNES_TAKE };
  const since = at - fadeTime;
  arrive(sword, at, timed, gap, blow.slope);
  fall(drawing, since, blow, look);
  sword.write(clamp((since - nameBack) / NAME_TAKES, 0, 1));
  return streakOf(scene, blow, since);
}
