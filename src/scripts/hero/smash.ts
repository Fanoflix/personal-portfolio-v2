import { clamp, mix } from "../dom";
import { expoOut, smooth } from "../motion";
import { arrive, IMPACT_TIME } from "./arrival";
import type { Drawing } from "./drawings";
import { chance } from "./fray";
import type { Ground } from "./ground";
import type { Layer } from "./layer";
import type { Look } from "./look";
import type { Bit } from "./wreck";

interface Scene {
  sword: Layer;
  drawing: Layer;
  ground: Ground;
  look: Look;
}

const RUNES_TAKE = 180;
const NAME_TAKES = 560;
const GLOW_FADES = 180;
const JOLT = 85;
const APART = 0.3;
const SHOVE = 34;
const SHOVE_NEAR = 170;
const PULL = 6400;
const HOLDS = 26;
const LATE = 34;
const PUSH = 105;
const TIPS = 88;
const TIP_TIME = 0.25;
const SLIDES = 1.7;
const UNDER = 10;
const CLOSES = 150;
const SWIRL = 150;

const picker = (index: number) => (salt: number) => chance(index * 1.3 + salt);

function planOf(bit: Bit, index: number, high: number, look: Look) {
  const pick = picker(index);
  const up = clamp(-bit.y / high, 0, 1);
  const lift =
    bit.y * APART * mix(0.2, 0.75, pick(0.9)) * (look.breakApart / 100);
  const waits = bit.isHot
    ? 0
    : ((1 - up) * HOLDS + pick(0.6) * LATE) * (look.breakGap / 100);
  const size = Math.hypot(bit.right - bit.left, bit.bottom - bit.top);
  return { pick, up, lift, waits, sinks: size - bit.bottom - lift + UNDER };
}

const pullOf = ({ breakFall }: Look) => PULL * (breakFall / 100) ** 2;

function fallTime(drawing: Drawing, look: Look) {
  const times = drawing.wreck().map((bit, index) => {
    if (bit.isVoid) {
      return CLOSES / (look.breakFall / 100);
    }
    const { waits, sinks } = planOf(bit, index, drawing.high, look);
    return waits + Math.sqrt((2 * sinks) / pullOf(look)) * 1000;
  });
  return Math.max(0, ...times);
}

export const smashTime = (drawing: Drawing, look: Look) =>
  look.fadeTime +
  Math.max(
    IMPACT_TIME,
    fallTime(drawing, look),
    look.nameBack + NAME_TAKES,
    look.runesBack + RUNES_TAKE,
  );

function fall(layer: Layer, since: number, ground: Ground, look: Look) {
  if (since <= 0) {
    return;
  }
  const { high, middle } = layer.drawing!;
  const from = (ground.x - layer.shift) / layer.scale;
  const jolt = expoOut(since / JOLT);
  const apart = APART * (look.breakApart / 100) * jolt;
  const tipTime = TIP_TIME / (look.breakFall / 100);
  layer.seen = 1 - smooth(since / GLOW_FADES);
  layer.break((bit, index) => {
    if (bit.isVoid) {
      const closed = (since * look.breakFall) / 100 / CLOSES;
      return closed < 1
        ? {
            x: 0,
            y: 0,
            turn: SWIRL * closed,
            pivot: [bit.x, bit.y],
            size: (1 - closed) ** 2,
          }
        : null;
    }
    const { pick, up, lift, waits, sinks } = planOf(bit, index, high, look);
    const time = Math.max(0, since - waits) / 1000;
    const dropped = (pullOf(look) / 2) * time ** 2;
    if (dropped > sinks) {
      return null;
    }
    const way = bit.x < from ? -1 : 1;
    const tipped = clamp(time / tipTime, 0, 1) ** 1.25;
    const shoved =
      SHOVE * Math.exp(-Math.abs(bit.x - from) / SHOVE_NEAR) * jolt;
    const slides = (bit.isHot ? SLIDES : 1) * mix(0.4, 1.25, pick(0.4));
    const thrown = (shoved + PUSH * up * slides * tipped) * look.breakPush;
    const turned = mix(0.5, 1, up) * mix(0.3, 1.2, pick(0.8)) * tipped;
    return {
      x: (bit.x - middle) * apart + (way * thrown) / 100,
      y: lift * jolt + dropped,
      turn:
        (way * TIPS * turned + (pick(0.2) - 0.5) * 16 * jolt) *
        (look.breakTip / 100),
      pivot: [way > 0 ? bit.right : bit.left, bit.bottom],
    };
  });
}

export function smash(
  { sword, drawing, ground, look }: Scene,
  at: number,
  gap: number,
) {
  const { fadeTime, nameBack, runesBack } = look;
  const timed = {
    ...look,
    holdTime: runesBack,
    gleamTime: RUNES_TAKE,
  };
  arrive(sword, at, timed, gap);
  fall(drawing, at - fadeTime, ground, look);
  sword.write(clamp((at - fadeTime - nameBack) / NAME_TAKES, 0, 1));
}
