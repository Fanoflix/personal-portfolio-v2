import { $$, clamp, mix } from "../dom";
import { easeOut } from "../motion";
import { chance } from "./fray";
import type { Layer } from "./layer";
import { KNOTS } from "./lines";

const STAGGER = 0.4;
const SIZE = KNOTS * 2;
const LIFT = 26;
const FADE_FROM = 0.78;

interface Thread {
  knots: Float32Array;
  opacity: number;
}

interface Flight {
  from: Float32Array;
  to: Float32Array;
  now: Float32Array;
  opacity: number;
  delay: number;
  aside: number;
  lift: number;
}

const placeOf = ({ knots }: Thread) =>
  knots[0] + knots[SIZE - 2] + (knots[1] + knots[SIZE - 1]) * 0.35;

const ordered = (threads: Thread[]) =>
  threads.toSorted((a, b) => placeOf(a) - placeOf(b));

function aligned(from: Float32Array, to: Float32Array) {
  const across = (from[SIZE - 2] - from[0]) * (to[SIZE - 2] - to[0]);
  const down = (from[SIZE - 1] - from[1]) * (to[SIZE - 1] - to[1]);
  if (across + down >= 0) {
    return from;
  }
  return from.map((_, i) => from[SIZE - 2 - i + (i % 2) * 2]);
}

export class Threads {
  private paths: SVGPathElement[];
  private flights: Flight[] = [];
  private stand = { shift: 0, scale: 1 };

  constructor(private group: SVGGElement) {
    this.paths = $$<SVGPathElement>("path", group);
  }

  begin(past: Layer, now: Layer) {
    const source = this.flights.length ? this.stand : past;
    const start: Thread[] = this.flights.length
      ? this.flights.map(({ now: knots, opacity }) => ({ knots, opacity }))
      : past.drawing!.lines;
    const moved = start.map(({ knots, opacity }) => ({
      opacity,
      knots: knots.map((value, i) =>
        i % 2
          ? (value * source.scale) / now.scale
          : (value * source.scale + source.shift - now.shift) / now.scale,
      ),
    }));
    const from = ordered(moved);
    const to = ordered(now.drawing!.lines);
    const count = Math.max(from.length, to.length);
    this.flights = Array.from({ length: count }, (_, i) => {
      const old = from[Math.floor((i * from.length) / count)];
      const next = to[Math.floor((i * to.length) / count)];
      const far = Math.hypot(
        next.knots[0] - old.knots[0],
        next.knots[1] - old.knots[1],
      );
      const knots = aligned(old.knots, next.knots);
      return {
        from: knots,
        to: next.knots,
        now: knots.slice(),
        opacity: (old.opacity + next.opacity) / 2,
        delay: chance(i + 0.2) * STAGGER,
        aside: (chance(i + 0.4) - 0.5) * far * 0.7,
        lift: LIFT * (0.3 + chance(i + 0.6)),
      };
    });
    this.stand = { shift: now.shift, scale: now.scale };
    this.group.setAttribute(
      "transform",
      `translate(${now.shift} ${now.base}) scale(${now.scale})`,
    );
  }

  step(share: number) {
    const drawn = this.paths.map(() => "");
    this.flights.forEach((flight) => {
      const { from, to, now, delay, aside, lift, opacity } = flight;
      const gone = easeOut(clamp(share * (1 + STAGGER) - delay, 0, 1));
      const arc = Math.sin(gone * Math.PI);
      let path = "";
      for (let i = 0; i < SIZE; i += 2) {
        now[i] = mix(from[i], to[i], gone) + aside * arc;
        now[i + 1] = mix(from[i + 1], to[i + 1], gone) - lift * arc;
        path += `${i ? "L" : "M"}${now[i].toFixed(1)} ${now[i + 1].toFixed(1)}`;
      }
      const slot = clamp(Math.floor(opacity * 3), 0, 2);
      drawn[slot] += path;
    });
    this.paths.forEach((path, i) => path.setAttribute("d", drawn[i]));
    const left = 1 - clamp((share - FADE_FROM) / (1 - FADE_FROM), 0, 1);
    this.group.style.opacity = `${left}`;
  }

  clear() {
    this.flights = [];
    this.paths.forEach((path) => path.setAttribute("d", ""));
  }
}
