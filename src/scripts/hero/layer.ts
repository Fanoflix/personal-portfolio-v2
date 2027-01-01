import { $, isTouch } from "../dom";
import type { Drawing, Picture } from "./drawings";
import { shadowOf } from "./lettering";
import { type Bit, put } from "./wreck";

interface Pose {
  x: number;
  y: number;
  turn: number;
}

const RIM = 8;
const LEVEL = new DOMMatrix();

export class Layer {
  drawing: Drawing | null = null;
  shift = 0;
  scale = 1;
  base = 0;
  sink = 0;
  seen = 0;
  from = 0;
  written = 1;
  gleam = 1;

  readonly art: SVGGElement;
  readonly shards: SVGPathElement;
  readonly front: SVGPathElement;
  private wreck: SVGGElement;

  private moving: Picture | null = null;

  constructor(
    private group: SVGGElement,
    root: HTMLElement,
    readonly slot: string,
  ) {
    this.art = $(".art", group);
    this.shards = $(".shards", group);
    this.wreck = $(".wreck", group);
    this.front = $(`#front-${slot} path`, root);
  }

  hang(drawing: Drawing) {
    this.calm();
    this.drawing = drawing;
    this.art.replaceChildren(drawing.art);
  }

  clear() {
    this.chain?.rest();
    this.calm();
    this.drawing = null;
    this.seen = 0;
    this.art.replaceChildren();
  }

  stand(shift: number, base: number, scale: number) {
    Object.assign(this, { shift, base, scale });
    this.move();
  }

  sinkBy(sink: number) {
    this.sink = sink;
    this.move();
  }

  write(share: number) {
    this.written = shadowOf(share);
    this.drawing?.write(share);
  }

  get picture() {
    return this.moving ?? this.drawing?.picture;
  }

  pose({ x, y, turn }: Pose, gap: number) {
    const middle = this.footing;
    const place = new DOMMatrix()
      .translate(x + middle, y)
      .rotate(turn)
      .translate(-middle, 0);
    this.figure.setAttribute("transform", place.toString());
    this.chain?.swing(gap, place);
    this.cast(place);
  }

  swing(gap: number) {
    const { chain } = this;
    if (!chain?.isMoving) {
      return false;
    }
    chain.swing(gap, LEVEL);
    this.recast();
    return chain.isMoving;
  }

  get chain() {
    return this.drawing?.chain;
  }

  scatter(path: string) {
    this.shards.setAttribute("d", path);
    this.shards.style.fill = "var(--bg)";
  }

  raise() {
    this.group.parentElement!.append(this.group);
  }

  break(bits: Bit[], placeOf: (bit: Bit, index: number) => DOMMatrix | null) {
    if (!this.wreck.childElementCount) {
      this.wreck.replaceChildren(...bits.map(({ node }) => node));
    }
    this.art.style.opacity = "0";
    bits.forEach((bit, index) => put(bit, placeOf(bit, index)));
  }

  light(share: number) {
    this.gleam = share;
    this.group.style.setProperty("--gleam", `${share}`);
  }

  get feet() {
    const { outline } = this.drawing!;
    return [outline[0][0], outline.at(-1)![0]];
  }

  get footing() {
    const [left, right] = this.feet;
    return (left + right) / 2;
  }

  get stance() {
    const [left, right] = this.feet;
    return (right - left) / 2;
  }

  private cast(place: DOMMatrix) {
    if (isTouch) {
      return;
    }
    const { picture, letters, shape } = this.drawing!;
    const { x, y, width, height, id } = picture;
    if (!this.moving) {
      const canvas = document.createElement("canvas");
      Object.assign(canvas, { width, height });
      this.moving = { ...picture, canvas, id: `${id}-moving`, version: 0 };
    }
    const context = this.moving.canvas.getContext("2d")!;
    context.reset();
    context.translate(-x, -y);
    context.fill(new Path2D(letters()));
    context.save();
    context.transform(place.a, place.b, place.c, place.d, place.e, place.f);
    context.fill(new Path2D(shape), "evenodd");
    this.chain?.trace(context);
    context.restore();
    context.globalCompositeOperation = "destination-in";
    context.fillRect(x + RIM, y + RIM, width - RIM * 2, height - RIM);
    this.moving.version++;
  }

  get figure() {
    return this.drawing!.figure;
  }

  shine(strength: number) {
    this.group.style.setProperty("--shine", `${strength}`);
  }

  rest() {
    this.figure.removeAttribute("transform");
    this.recast();
  }

  private recast() {
    if (this.chain?.isMoving) {
      this.cast(LEVEL);
    } else {
      this.moving = null;
    }
  }

  calm() {
    this.art.removeAttribute("filter");
    this.art.removeAttribute("clip-path");
    this.art.removeAttribute("transform");
    this.art.style.opacity = "";
    this.wreck.replaceChildren();
    this.shards.setAttribute("d", "");
    this.shards.style.fill = "";
    if (this.drawing) {
      this.rest();
      this.figure.style.visibility = "";
    }
    this.write(1);
    this.light(1);
    this.drawing?.strokes.forEach((stroke) =>
      stroke.removeAttribute("stroke-dasharray"),
    );
    this.sinkBy(0);
  }

  private move() {
    const { shift, base, sink, scale } = this;
    this.group.setAttribute(
      "transform",
      `translate(${shift} ${base + sink}) scale(${scale})`,
    );
  }
}
