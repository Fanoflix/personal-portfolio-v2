import { $, isCalm, mix } from "./dom";

type Ease = (share: number) => number;
type Part =
  | "rippleRight"
  | "rippleLeft"
  | "leftTop"
  | "leftBottom"
  | "rightTop"
  | "rightBottom";

const DELAY = 150;
const LENGTH = 1350;
const HOLD_AFTER = 160;
const SLOW_RATE = 0.25;
const RIPPLE_DISTANCE = 60;

const SPIKES: [Part, from: string, to: string][] = [
  [
    "leftTop",
    "13.2 110.8 5.3 112.2 0 113.5 27.9 140 28.1 128.1 13.2 110.8",
    "13.2 110.8 41.1 51.1 0 113.5 27.9 140 28.1 128.1 13.2 110.8",
  ],
  [
    "leftBottom",
    "53.8 160.8 55.6 159.4 51.7 162.5 53.8 160.8",
    "75.7 185.3 55.6 159.4 51.7 162.5 75.7 185.3",
  ],
  [
    "rightTop",
    "147 121.2 140.8 118.8 129.8 130.8 135.5 139.3 153.6 123.7 147 121.2",
    "93.9 15.4 140.8 118.8 129.8 130.8 135.5 139.3 153.6 123.7 93.9 15.4",
  ],
  [
    "rightBottom",
    "106.3 161.1 108 162.9 104 158.7 106.3 161.1",
    "82 185.3 108 162.9 104 158.7 82 185.3",
  ],
];

const inQuad: Ease = (t) => t * t;
const inExpo: Ease = (t) => (t ? 2 ** (10 * t - 10) : 0);
const inBack: Ease = (t) => t * t * (3 * t - 2);
const out =
  (ease: Ease): Ease =>
  (t) =>
    1 - ease(1 - t);
const inOut =
  (ease: Ease): Ease =>
  (t) =>
    t < 0.5 ? ease(t * 2) / 2 : 1 - ease(2 - t * 2) / 2;
const outIn =
  (ease: Ease): Ease =>
  (t) =>
    t < 0.5 ? (1 - ease(1 - t * 2)) / 2 : (ease(t * 2 - 1) + 1) / 2;
const inElastic =
  (strength: number, period: number): Ease =>
  (t) => {
    if (t === 0 || t === 1) {
      return t;
    }
    const turn = Math.PI * 2;
    const shift = (period / turn) * Math.asin(1 / strength);
    return (
      -strength *
      2 ** (10 * (t - 1)) *
      Math.sin(((t - 1 - shift) * turn) / period)
    );
  };

const tween = (
  time: number,
  start: number,
  length: number,
  from: number,
  to: number,
  ease: Ease,
) => mix(from, to, ease(Math.max(0, Math.min(1, (time - start) / length))));

const numbers = (points: string) => points.split(" ").map(Number);

const SPIKE_EASE = outIn(inBack);
const SWELL_EASE = out(inElastic(6, 0.5));
const SETTLE_EASE = out(inElastic(3, 0.4));

class LogoPlayer {
  rate = 1;
  private time = 0;
  private before = 0;
  private frame = 0;
  private spikes: { polygon: Element; from: number[]; to: number[] }[];
  private ripples: { polygon: SVGElement; side: number }[];

  constructor(private logo: SVGSVGElement) {
    const part = (name: Part) => $<SVGElement>(`[data-part="${name}"]`, logo);
    this.spikes = SPIKES.map(([name, from, to]) => ({
      polygon: part(name),
      from: numbers(from),
      to: numbers(to),
    }));
    this.ripples = [
      { polygon: part("rippleLeft"), side: -1 },
      { polygon: part("rippleRight"), side: 1 },
    ];
  }

  play() {
    if (isCalm) {
      return;
    }
    cancelAnimationFrame(this.frame);
    this.time = 0;
    this.before = performance.now();
    this.draw();
    this.frame = requestAnimationFrame(this.step);
  }

  private step = (now: number) => {
    this.time += Math.max(0, now - this.before) * this.rate;
    this.before = now;
    this.draw();
    if (this.time < LENGTH) {
      this.frame = requestAnimationFrame(this.step);
    }
  };

  private draw() {
    const time = this.time - DELAY;
    const stretch =
      time < 120
        ? tween(time, 0, 120, 1, 3, inQuad)
        : tween(time, 120, 100, 3, 1, out(inQuad));
    const scale =
      time < 500
        ? tween(time, 0, 500, 1, 1.4, SWELL_EASE)
        : tween(time, 500, 700, 1.4, 1, SETTLE_EASE);
    this.logo.style.opacity = `${tween(time, 0, 175, 0, 1, SPIKE_EASE)}`;
    this.logo.style.transform = `scaleY(${stretch}) scale(${scale})`;

    const grown = tween(time, 0, 650, 0, 1, SPIKE_EASE);
    this.spikes.forEach(({ polygon, from, to }) => {
      const points = from.map((value, i) => mix(value, to[i], grown));
      polygon.setAttribute("points", points.join(" "));
    });

    const away =
      time < 360
        ? tween(time, 0, 550, 0, 1, out(inExpo))
        : tween(time, 510, 275, 1, 0, inOut(inBack));
    this.ripples.forEach(({ polygon, side }) => {
      polygon.style.transform = `translateX(${side * RIPPLE_DISTANCE * away}px)`;
      polygon.style.opacity = `${1 - 0.75 * away}`;
    });
  }
}

export function playLogoOn(
  root: HTMLElement,
  selector: string,
  logo: SVGSVGElement,
) {
  const player = new LogoPlayer(logo);
  let holding = 0;
  const release = () => {
    clearTimeout(holding);
    player.rate = 1;
  };
  const isTrigger = (target: EventTarget | null) =>
    (target as Element).closest(selector);

  root.addEventListener("pointerdown", ({ target, button }) => {
    if (button === 0 && isTrigger(target)) {
      release();
      player.play();
      holding = window.setTimeout(() => {
        player.rate = SLOW_RATE;
      }, HOLD_AFTER);
    }
  });
  root.addEventListener("click", ({ target, detail }) => {
    if (detail === 0 && isTrigger(target)) {
      player.play();
    }
  });
  addEventListener("pointerup", release);
  addEventListener("pointercancel", release);
  return player;
}
