import { clamp } from "../dom";
import { smooth } from "../motion";
import { arrivalTime, landingTime } from "./arrival";
import type { Look } from "./look";

const within = (at: number, from: number, lasts: number) =>
  lasts > 0 ? clamp((at - from) / lasts, 0, 1) : Number(at >= from);

const STRIKE_HOLDS = 240;
const STRIKE_FADES = 500;

export const lengthOf = (look: Look) =>
  Math.max(
    look.lineStart + look.lineTime,
    look.lightStart + look.lightTime,
    look.monumentStart + arrivalTime(look),
    look.nameStart + look.nameTime,
  );

export const formed = (at: number, { lineStart, lineTime }: Look) =>
  within(at, lineStart, lineTime);

const landsAt = (look: Look) => look.monumentStart + landingTime(look);

function struck(since: number, { flash, hitForce }: Look) {
  const burst = clamp((flash * hitForce) / 1e4, 0, 1);
  return since < 0
    ? 0
    : burst * (1 - smooth((since - STRIKE_HOLDS) / STRIKE_FADES));
}

export const lit = (at: number, look: Look) =>
  Math.max(
    within(at, look.lightStart, look.lightTime),
    struck(at - landsAt(look), look),
  );

export const written = (at: number, { nameStart, nameTime }: Look) =>
  within(at, nameStart, nameTime);
