import { clamp } from "../dom";
import { arrivalTime } from "./arrival";
import type { Look } from "./look";

const within = (at: number, from: number, lasts: number) =>
  lasts > 0 ? clamp((at - from) / lasts, 0, 1) : Number(at >= from);

export const lengthOf = (look: Look) =>
  Math.max(
    look.lineStart + look.lineTime,
    look.lightStart + look.lightTime,
    look.monumentStart + arrivalTime(look),
    look.nameStart + look.nameTime,
  );

export const formed = (at: number, { lineStart, lineTime }: Look) =>
  within(at, lineStart, lineTime);

export const lit = (at: number, { lightStart, lightTime }: Look) =>
  within(at, lightStart, lightTime);

export const written = (at: number, { nameStart, nameTime }: Look) =>
  within(at, nameStart, nameTime);
