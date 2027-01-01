import { clamp, mix } from "../dom";

export interface Hanging {
  x: number;
  y: number;
  pitch: number;
}

interface Spot {
  x: number;
  y: number;
  beforeX: number;
  beforeY: number;
}

interface Place {
  x: number;
  y: number;
}

const STEP = 1 / 240;
const PULL = 3000;
const DRAG = 1.5;
const TIGHTENS = 14;
const LEAST_FOLD = 0.5;
const FASTEST = 1500;
const STILL = 2.5;
const CLOSE = 0.2;
const REACH = 15;
const SHOVE = 0.45;
const MOST_SHOVE = 460;
const KNOCK = 620;

export class Chain {
  private spots: Spot[] | null = null;
  private hook: Place;
  private turns: DOMMatrix[] = [];
  private owed = 0;
  private bodies: Path2D[][];

  constructor(
    private hanging: Hanging,
    private links: SVGGElement[],
    bodies: string[][],
  ) {
    this.hook = hanging;
    this.bodies = bodies.map((paths) => paths.map((path) => new Path2D(path)));
  }

  get isMoving() {
    return this.spots !== null;
  }

  rest() {
    this.spots = null;
    this.owed = 0;
    this.turns = [];
    this.links.forEach((link) => link.removeAttribute("transform"));
  }

  swing(gap: number, place: DOMMatrix) {
    const { x, y } = this.hanging;
    const spots = (this.spots ??= this.hung(place));
    const from = this.hook;
    const to = place.transformPoint({ x, y });
    this.owed += gap;
    const steps = Math.floor(this.owed / STEP);
    this.owed -= steps * STEP;
    for (let i = 1; i <= steps; i++) {
      this.fall(spots);
      this.tighten(spots, {
        x: mix(from.x, to.x, i / steps),
        y: mix(from.y, to.y, i / steps),
      });
    }
    if (steps) {
      this.hook = to;
    }
    if (place.isIdentity && this.isStill(spots)) {
      this.rest();
      return;
    }
    this.turn(spots, place.inverse());
  }

  push(from: Place, to: Place, seconds: number) {
    const speed = (way: number) =>
      clamp((way / seconds) * SHOVE, -MOST_SHOVE, MOST_SHOVE);
    const wide = to.x - from.x;
    const tall = to.y - from.y;
    const isHit = ({ x, y }: Place) => {
      const along = (x - from.x) * wide + (y - from.y) * tall;
      const share = clamp(along / (wide ** 2 + tall ** 2 || 1), 0, 1);
      const far = Math.hypot(
        from.x + wide * share - x,
        from.y + tall * share - y,
      );
      return far < REACH;
    };
    const still = new DOMMatrix();
    const spots = this.spots ?? this.hung(still);
    const hit = spots.slice(1).filter(isHit);
    if (!hit.length) {
      return false;
    }
    hit.forEach((spot) => {
      spot.beforeX = mix(spot.beforeX, spot.x - speed(wide) * STEP, 0.5);
      spot.beforeY = mix(spot.beforeY, spot.y - speed(tall) * STEP, 0.5);
    });
    this.spots = spots;
    return true;
  }

  knock() {
    const { spots, hanging } = this;
    spots?.forEach((spot, i) => {
      const share = i / (spots.length - 1);
      spot.beforeX -= Math.sign(hanging.x) * KNOCK * share * STEP;
    });
  }

  trace(context: CanvasRenderingContext2D) {
    this.bodies.forEach((paths, i) => {
      context.save();
      const turn = this.turns[i];
      if (turn) {
        context.transform(turn.a, turn.b, turn.c, turn.d, turn.e, turn.f);
      }
      paths.forEach((path) => context.fill(path, "evenodd"));
      context.restore();
    });
  }

  private hung(place: DOMMatrix) {
    const { x, y, pitch } = this.hanging;
    this.hook = place.transformPoint({ x, y });
    return Array.from({ length: this.links.length + 1 }, (_, i): Spot => {
      const spot = place.transformPoint({ x, y: y + i * pitch });
      return { x: spot.x, y: spot.y, beforeX: spot.x, beforeY: spot.y };
    });
  }

  private fall(spots: Spot[]) {
    const kept = Math.exp(-DRAG * STEP);
    const most = FASTEST * STEP;
    spots.forEach((spot) => {
      const wide = (spot.x - spot.beforeX) * kept;
      const tall = (spot.y - spot.beforeY) * kept;
      const held = Math.min(1, most / (Math.hypot(wide, tall) || 1));
      spot.beforeX = spot.x;
      spot.beforeY = spot.y;
      spot.x += wide * held;
      spot.y += tall * held + PULL * STEP ** 2;
    });
  }

  private tighten(spots: Spot[], hook: Place) {
    const { pitch } = this.hanging;
    const hold = (from: number, to: number, long: number, isLeast = false) => {
      const [a, b] = [spots[from], spots[to]];
      const wide = b.x - a.x;
      const tall = b.y - a.y;
      const far = Math.hypot(wide, tall) || 0.001;
      if (isLeast && far >= long) {
        return;
      }
      const off = (far - long) / far;
      const give = from ? 0.5 : 0;
      a.x += wide * off * give;
      a.y += tall * off * give;
      b.x -= wide * off * (1 - give);
      b.y -= tall * off * (1 - give);
    };
    for (let round = 0; round < TIGHTENS; round++) {
      Object.assign(spots[0], hook);
      for (let i = 1; i < spots.length; i++) {
        hold(i - 1, i, pitch);
        if (i > 1) {
          hold(i - 2, i, pitch * LEAST_FOLD, true);
        }
      }
    }
  }

  private isStill(spots: Spot[]) {
    const { x, y, pitch } = this.hanging;
    return spots.every(
      (spot, i) =>
        Math.hypot(spot.x - spot.beforeX, spot.y - spot.beforeY) <
          STILL * STEP &&
        Math.hypot(spot.x - x, spot.y - y - i * pitch) < CLOSE * (1 + i),
    );
  }

  private turn(spots: Spot[], back: DOMMatrix) {
    const { x, y, pitch } = this.hanging;
    const local = spots.map((spot) => back.transformPoint(spot));
    this.turns = this.links.map((link, i) => {
      const [from, to] = [local[i], local[i + 1]];
      const angle = (Math.atan2(from.x - to.x, to.y - from.y) * 180) / Math.PI;
      const turn = new DOMMatrix()
        .translate(from.x, from.y)
        .rotate(angle)
        .translate(-x, -y - i * pitch);
      link.setAttribute("transform", turn.toString());
      return turn;
    });
  }
}
