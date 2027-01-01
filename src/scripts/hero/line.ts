import { $, $$, clamp, isCalm, isTouch, mix, whenIdle } from "../dom";
import { easeOut, expoOut } from "../motion";
import { Loop } from "../motion";
import { arrive, paceOf } from "./arrival";
import { burstOf } from "./burst";
import { CHANGES, within } from "./changes";
import type { Drawing, Point } from "./drawings";
import { formed, lengthOf, lit, written } from "./entrance";
import {
  cornersOf,
  giving,
  type Ground,
  groundAt,
  isFlat,
  LEVEL,
  looseEnds,
} from "./ground";
import { Layer } from "./layer";
import { LOOK, type Look } from "./look";
import { ridgePath } from "./ridge";
import { between, pathOf, spread } from "./shape";
import { bladeFor, blowOf, smash, smashTime } from "./smash";
import { Threads } from "./threads";

export interface Horizon {
  middle: number;
  base: number;
  reach: number;
  left: number;
  right: number;
  now: Layer;
  past: Layer | null;
  ground: Ground;
}

interface Hooks {
  open: (opened: number, lit: number) => void;
  fog: (isThere: boolean) => void;
  strike: (force: number) => void;
  shift: (horizon: Horizon) => void;
  start: () => void;
  ready: () => void;
  settle: () => void;
}

const UNLIT = 0.5;
const SIDE_ROOM = 24;
const TOP_ROOM = 14;
const UNDER = 3;
const LEAST_REACH = 210;
const MOST_REACH = 780;
const GROUND_STEP = 4;
const LOOSE_WIDTH = 0.9;
const SHAKE_CALMS = 0.055;
const SHAKE_TURNS = 74;
const SHAKE_ENDS = 0.4;
const LONGEST_GAP = 0.05;
const HALF_GONE = 0.05;

export class HorizonLine {
  horizon: Horizon;

  private thread: SVGPathElement;
  private grit: SVGElement;
  private loose: SVGPathElement;
  private burst: SVGPathElement;
  private outline: SVGPathElement;
  private hollow: SVGPathElement;
  private opening: SVGPathElement;
  private fade: SVGLinearGradientElement;
  private layers: Layer[];
  private threads: Threads;

  private look: Look = LOOK;
  private points: Float32Array | null = null;
  private opened = 0;
  private lit = 0;
  private frame = 0;
  private isOpening = false;
  private isReturning = false;
  jolt = 0;
  private isStruck = false;
  private streak = "";
  private sway: Loop;

  constructor(
    private root: HTMLElement,
    private text: HTMLElement,
    private target: Drawing,
    private hooks: Hooks,
  ) {
    this.thread = $(".thread", root);
    this.grit = $("#grit feFuncA", root);
    this.loose = $(".loose", root);
    this.burst = $(".burst", root);
    this.outline = $(".outline", root);
    this.hollow = $(".hollow", root);
    this.opening = $("#opening path", root);
    this.fade = $("#line-fade", root);
    this.threads = new Threads($(".threads", root));
    this.layers = $$<SVGGElement>(".layer", root).map(
      (group) => new Layer(group, root, group.dataset.slot!),
    );
    const [now] = this.layers;
    this.horizon = {
      middle: 0,
      base: 0,
      reach: 0,
      left: 0,
      right: 0,
      now,
      past: null,
      ground: { ...LEVEL },
    };
    now.hang(target);
    now.seen = 1;
    this.sway = new Loop(root, (gap) => this.swing(gap));
    if (!isCalm) {
      this.pushWithPointer();
    }
  }

  dress(look: Look) {
    const keys = [
      "long",
      "bold",
      "jag",
      "dent",
      "dentWide",
      "dentHard",
      "dentLoose",
    ] as const;
    const isSame = keys.every((key) => look[key] === this.look[key]);
    this.look = look;
    if (!isSame) {
      this.place(this.horizon.now);
      this.stretch();
    }
  }

  measure() {
    const box = this.root.getBoundingClientRect();
    const middle = Math.round(box.width / 2);
    const base = Math.round(this.text.getBoundingClientRect().top - box.top);
    const reach = Math.round(clamp(box.width * 0.33, LEAST_REACH, MOST_REACH));
    Object.assign(this.horizon, { middle, base, reach });
    if (!this.isOpening) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.settle();
    }
    this.place(this.horizon.now);
    this.stretch();
  }

  open() {
    const { now, ground } = this.horizon;
    const { look } = this;
    const pace = paceOf(look);
    const paced = {
      ...look,
      holdTime: look.holdTime * pace,
      gleamTime: look.gleamTime * pace,
    };
    const length = lengthOf(look);
    let before = 0;
    const step = (share: number) => {
      const at = share * length;
      const gap = clamp((at - before) / 1000, 0, LONGEST_GAP);
      before = at;
      this.light(formed(at, look), lit(at, look));
      const since = (at - look.monumentStart) * pace;
      arrive(now, since, paced, gap * pace);
      this.quake((since - look.fadeTime) / 1000);
      this.reshape();
      now.write(written(at, look));
      if (share === 1) {
        this.isOpening = false;
        this.settle();
        this.hooks.ready();
      }
    };
    now.chain?.rest();
    this.settle();
    this.hooks.fog(false);
    this.isOpening = true;
    this.isStruck = false;
    ground.share = 0;
    this.reshape();
    step(0);
    this.animate(length, step);
  }

  draw(target: Drawing) {
    if (target === this.target) {
      return;
    }
    this.target = target;
    if (!this.opened && !this.isOpening) {
      const { now } = this.horizon;
      now.hang(target);
      this.place(now);
      return;
    }
    this.hooks.fog(true);
    if (this.isOpening) {
      this.horizon.now.calm();
      this.shakeTo(0);
      this.hooks.ready();
    }
    if (this.isReturning) {
      this.streak = "";
      this.layers.forEach((layer) => layer.calm());
      this.shakeTo(0);
    }
    this.isOpening = this.isReturning = false;
    this.light(1, 1);
    const { horizon } = this;
    const change = CHANGES[this.look.change];
    const before = horizon.now;
    const other = this.layers.find((layer) => layer !== before)!;
    if (other.drawing !== target) {
      other.clear();
      other.hang(target);
    }
    before.from = before.seen;
    other.from = other.seen;
    Object.assign(horizon, { now: other, past: before });
    this.place(other);
    if (target.isPlanted && other.seen < HALF_GONE && !isTouch) {
      this.comeBack(before, other);
      return;
    }
    const isShaped = this.look.change === "outline";
    const isThreaded = this.look.change === "threads";
    if (isThreaded) {
      this.threads.begin(before, other);
    } else {
      this.threads.clear();
    }
    const { ground } = horizon;
    const dented = ground.share;
    ground.since = -1;
    const from = this.points ?? this.shapeOf(before);
    const to = this.shapeOf(other);
    const ease = change.ease ?? easeOut;
    this.animate(this.look.time, (share) => {
      other.seen = mix(other.from, 1, ease(within(share, change.enter)));
      before.seen = before.from * (1 - ease(within(share, change.leave)));
      change.effect(other, false);
      change.effect(before, true);
      if (dented || target.isPlanted) {
        ground.share = mix(dented, Number(target.isPlanted), easeOut(share));
        this.reshape();
      }
      if (isThreaded) {
        this.threads.step(share);
      }
      if (isThreaded || isShaped) {
        this.points = between(from, to, share);
        this.renderShape(share, isShaped);
      }
      if (share === 1) {
        this.settle();
      }
    });
  }

  private comeBack(drawing: Layer, sword: Layer) {
    const { look } = this;
    const { ground } = this.horizon;
    sword.calm();
    sword.raise();
    const scene = { sword, drawing, ground, look };
    const blow = blowOf(scene);
    const length = smashTime(blow, look);
    let before = 0;
    this.threads.clear();
    this.isReturning = true;
    this.isStruck = false;
    this.animate(length / paceOf(look), (share) => {
      const at = share * length;
      const gap = clamp((at - before) / 1000, 0, LONGEST_GAP);
      before = at;
      this.quake((at - look.fadeTime) / 1000);
      this.streak = smash(scene, blow, at, gap);
      this.reshape();
      if (share === 1) {
        this.settle();
      }
    });
  }

  private settle() {
    this.isReturning = false;
    this.streak = "";
    const { now, past, ground } = this.horizon;
    past?.clear();
    now.calm();
    now.seen = 1;
    this.horizon.past = null;
    this.points = null;
    this.threads.clear();
    this.hollow.setAttribute("d", "");
    this.outline.setAttribute("d", "");
    this.shakeTo(0);
    const { isPlanted, wreck } = now.drawing!;
    ground.share = Number(isPlanted);
    ground.since = -1;
    this.reshape();
    this.sway.wake();
    this.root.classList.remove("is-moving");
    this.hooks.settle();
    if (!isPlanted && !isTouch) {
      const blade = bladeFor(now, ground, this.look);
      whenIdle(() => void wreck(blade));
    }
  }

  private get isPosed() {
    return this.isOpening || this.isReturning;
  }

  private swing(gap: number) {
    return (
      !this.isPosed &&
      this.layers.map((layer) => layer.swing(gap)).some(Boolean)
    );
  }

  private pushWithPointer() {
    let last = { x: 0, y: 0, time: 0 };
    this.root.addEventListener("pointermove", (event) => {
      const { now } = this.horizon;
      if (this.isPosed || !now.chain) {
        return;
      }
      const { shift, scale, base, sink } = now;
      const box = this.root.getBoundingClientRect();
      const next = {
        x: (event.clientX - box.left - shift) / scale,
        y: (event.clientY - box.top - base - sink) / scale,
        time: event.timeStamp / 1000,
      };
      const gap = next.time - last.time;
      if (
        gap < LONGEST_GAP &&
        now.chain.push(last, next, Math.max(gap, 0.004))
      ) {
        this.sway.wake();
      }
      last = next;
    });
  }

  private shakeTo(jolt: number) {
    this.jolt = jolt;
    this.root.style.translate = jolt ? `0 ${jolt.toFixed(2)}px` : "";
  }

  private quake(since: number) {
    const { ground } = this.horizon;
    const force = this.look.hitForce / 100;
    if (since < 0) {
      return;
    }
    if (!this.isStruck) {
      this.isStruck = true;
      this.hooks.strike(force);
      this.horizon.now.chain?.knock();
    }
    const { shake } = this.look;
    const jolt =
      shake *
      force *
      Math.exp(-since / SHAKE_CALMS) *
      Math.cos(since * SHAKE_TURNS);
    this.shakeTo(since < SHAKE_ENDS ? jolt : 0);
    ground.share = giving(since);
    Object.assign(ground, { since, force });
  }

  private place(layer: Layer) {
    const { middle, base } = this.horizon;
    const drawing = layer.drawing!;
    const style = getComputedStyle(this.root);
    const wanted = parseFloat(style.getPropertyValue("--art-scale"));
    const room = base - $("nav").offsetHeight - TOP_ROOM;
    const wide = this.root.clientWidth - SIDE_ROOM;
    const scale = Math.min(wanted, room / drawing.high, wide / drawing.width);
    const shift = middle - drawing.middle * scale;
    if (drawing.isPlanted) {
      const { dent, dentWide, dentHard, swell } = this.look;
      layer.stand(shift, base + dent * scale, scale);
      Object.assign(this.horizon.ground, {
        x: shift + layer.footing * scale,
        deep: dent * scale,
        wide: dentWide * scale,
        foot: layer.stance * scale,
        hard: dentHard / 100,
        swell: swell * scale,
      });
    } else {
      layer.stand(shift, base, scale);
    }
    Object.assign(this.horizon, {
      left: shift + drawing.outline[0][0] * scale,
      right: shift + drawing.outline.at(-1)![0] * scale,
    });
  }

  private shapeOf({ drawing, shift, base, scale }: Layer) {
    return spread(
      drawing!.outline.map(([x, y]): Point => [
        x * scale + shift,
        y * scale + base,
      ]),
    );
  }

  private renderShape(share: number, hasLine: boolean) {
    const points = this.points!;
    const path = pathOf(points);
    const floor = this.horizon.base + UNDER;
    const left = hasLine ? 1 - expoOut(share) : 1 - within(share, [0.8, 1]);
    this.hollow.setAttribute(
      "d",
      `${path}L${points.at(-2)} ${floor}L${points[0]} ${floor}Z`,
    );
    this.hollow.style.opacity = `${left}`;
    this.outline.setAttribute("d", hasLine ? path : "");
    this.outline.style.opacity = `${left}`;
  }

  private stretch() {
    const { middle, reach } = this.horizon;
    const long = (reach * this.look.long) / 100;
    this.fade.setAttribute("x1", `${middle - long}`);
    this.fade.setAttribute("x2", `${middle + long}`);
    const jag = this.look.jag / 100;
    this.grit.setAttribute("slope", `${jag * 5}`);
    this.grit.setAttribute("intercept", `${1 - jag * 2.25}`);
    this.reshape();
  }

  private reshape() {
    const { middle, base, reach, ground } = this.horizon;
    const { long, bold, jag, dentLoose } = this.look;
    const half = (reach * long) / 100;
    const ridge = { middle, base, half, bold, jag: jag / 100 };
    this.thread.setAttribute(
      "d",
      ridgePath({
        ...ridge,
        corners: cornersOf(ground)
          .flat()
          .map(([x]) => x),
        heightAt: (x) => groundAt(x, ground),
      }),
    );
    this.loose.setAttribute(
      "d",
      looseEnds(ground, base, dentLoose / 100, bold + LOOSE_WIDTH),
    );
    this.burst.setAttribute(
      "d",
      burstOf(ground, base, this.horizon.now.scale, this.look) + this.streak,
    );
    this.widen();
    this.hooks.shift(this.horizon);
  }

  private widen() {
    const { middle, base, reach, ground } = this.horizon;
    const half = Math.max(reach, (reach * this.look.long) / 100);
    const open = half * expoOut(this.opened);
    const left = middle - open;
    const right = middle + open;
    let floor = "";
    if (!isFlat(ground)) {
      const count = Math.ceil((right - left) / GROUND_STEP);
      const spots = [
        ...Array.from({ length: count }, (_, i) => right - i * GROUND_STEP),
        ...cornersOf(ground)
          .flat()
          .map(([x]) => x)
          .filter((x) => x > left && x < right),
      ].sort((a, b) => b - a);
      for (const x of spots) {
        floor += `L${x.toFixed(1)} ${(base + groundAt(x, ground)).toFixed(2)}`;
      }
    }
    this.opening.setAttribute(
      "d",
      `M${left} 0H${right}V${base}${floor}L${left} ${base}Z`,
    );
  }

  private light(opened: number, lit: number) {
    if (opened === this.opened && lit === this.lit) {
      return;
    }
    Object.assign(this, { opened, lit });
    this.widen();
    const strength = mix(UNLIT, 1, lit);
    [this.thread, this.loose, this.burst].forEach((path) => {
      path.style.opacity = `${strength}`;
    });
    this.horizon.now.shine(strength);
    this.hooks.open(expoOut(opened), lit);
  }

  private animate(duration: number, step: (share: number) => void) {
    const start = performance.now();
    this.root.classList.add("is-moving");
    cancelAnimationFrame(this.frame);
    const run = (now: number) => {
      const share = isCalm ? 1 : clamp((now - start) / duration, 0, 1);
      this.frame = share < 1 ? requestAnimationFrame(run) : 0;
      step(share);
    };
    this.frame = requestAnimationFrame(run);
    this.hooks.start();
  }
}
