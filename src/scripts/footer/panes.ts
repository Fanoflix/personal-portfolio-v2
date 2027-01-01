import { $, $$, isCalm, isTouch } from "../dom";
import { Painter } from "../gl";
import { mediaElement, mediaOf, play } from "../media";
import { Glide, Loop } from "../motion";
import { currentTheme, onTheme } from "../theme";
import { PANES_SHADER } from "./shader";

type Box = [left: number, top: number, right: number, bottom: number];

const WIDENED = 1.5;
const FILM_PANE = 1;
const CAMP_PANE = 3;
const SECONDS = 0.23;
const SMALL = 861;
const DENSITY = isTouch ? 1.5 : 2;
const LEAST_GAP = isTouch ? 1 / 32 : 0;
const CAMP_VIEW = {
  dark: [0.452, 0.555, 0.5, 0],
  light: [0.5, 0.64, 0.35, 0],
};
const VIEWS = [
  [0.652, 0.04, 0.9, 0],
  [0.5, 0, 1.12, 0],
  [0.02, -0.15, 0.94, 1],
];

export class Panes {
  private items: HTMLElement[];
  private list: HTMLElement;
  private widths: Glide[];
  private powers: Glide[];
  private heat = new Glide(0, SECONDS);
  private film = document.createElement("video");
  private loop: Loop;
  private width = 0;
  private start = 0;
  private offset = 0;
  private ends = 0;
  private picked = -1;
  private age = 0;
  private waited = 0;
  private isReady = false;
  private loading = 0;

  private constructor(
    footer: HTMLElement,
    private painter: Painter,
    private canvas: HTMLCanvasElement,
  ) {
    this.items = $$(".panes li", footer);
    this.list = $(".panes ul", footer);
    this.widths = this.items.map(() => new Glide(1, SECONDS));
    this.powers = this.items.map(() => new Glide(0, SECONDS));
    this.loop = new Loop(canvas, (gap) => this.draw(gap));
    this.listen();
    new ResizeObserver(() => this.resize()).observe(canvas);
    onTheme(() => this.load());
    this.load();
  }

  static create(footer: HTMLElement) {
    const canvas = $<HTMLCanvasElement>(".panes canvas", footer);
    const painter = Painter.create(canvas, PANES_SHADER, DENSITY);
    return painter && new Panes(footer, painter, canvas);
  }

  private get columns() {
    return this.width < SMALL ? 2 : 4;
  }

  private async load() {
    const turn = ++this.loading;
    const sources = this.items.map((item) => mediaOf(item)!);
    this.film.pause();
    this.film = mediaElement(sources[FILM_PANE]) as HTMLVideoElement;
    const images = await Promise.all(
      sources.map(async ({ image }) => {
        const picture = new Image();
        picture.src = image;
        await picture.decode();
        return picture;
      }),
    );
    if (turn !== this.loading) {
      return;
    }
    images.forEach((image, index) =>
      this.painter.texture(`shot${index}`, image, { hasMips: true }),
    );
    this.isReady = true;
    this.aim();
  }

  private resize() {
    const [width] = this.painter.resize();
    const { left, height } = this.list.getBoundingClientRect();
    this.width = width;
    this.offset = left - this.canvas.getBoundingClientRect().left;
    this.start = Math.round(this.offset);
    this.ends = Math.round(height);
    this.aim();
  }

  private boxes() {
    const { columns, start, width, ends } = this;
    const hasRows = this.items.length > columns;
    const middle = Math.round(ends * 0.52);
    return this.items.map((_, index): Box => {
      const row = Math.floor(index / columns);
      const column = index % columns;
      const shares = this.widths
        .slice(row * columns, (row + 1) * columns)
        .map(({ value }) => value);
      const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
      const edge = (count: number) =>
        Math.round(
          start + (sum(shares.slice(0, count)) / sum(shares)) * (width - start),
        );
      return [
        edge(column),
        row ? middle : 0,
        edge(column + 1),
        hasRows && !row ? middle : ends,
      ];
    });
  }

  private aim() {
    const isWide = this.columns === 4;
    this.items.forEach((_, index) => {
      const isPicked = index === this.picked;
      this.widths[index].goal = isWide && isPicked ? WIDENED : 1;
      this.powers[index].goal = isPicked || !isWide ? 1 : 0;
    });
    this.heat.goal = this.picked === CAMP_PANE ? 1 : 0;
    if (this.picked === FILM_PANE && !isCalm) {
      play(this.film);
    } else {
      this.film.pause();
    }
    this.loop.wake();
  }

  private draw(passed: number) {
    this.waited += passed;
    if (this.waited < LEAST_GAP) {
      return true;
    }
    const gap = this.waited;
    this.waited = 0;
    this.age += gap;
    const isMoving = [this.heat, ...this.widths, ...this.powers]
      .map((glide) => glide.tick(gap))
      .some(Boolean);
    if (!this.isReady) {
      return false;
    }
    if (this.picked === FILM_PANE && this.film.readyState > 2) {
      this.painter.texture(`shot${FILM_PANE}`, this.film);
    }
    const uniforms: Record<string, number[]> = {};
    const views = [...VIEWS, CAMP_VIEW[currentTheme()]];
    this.boxes().forEach((box, index) => {
      const [left, top, right, bottom] = box;
      uniforms[`pane${index}`] = box;
      uniforms[`view${index}`] = views[index];
      Object.assign(this.items[index].style, {
        position: "absolute",
        left: `${left - this.offset}px`,
        top: `${top}px`,
        width: `${right - left}px`,
        height: `${bottom - top}px`,
      });
    });
    this.painter.draw({
      time: this.age + 40,
      ends: this.ends,
      heat: this.heat.value,
      still: isCalm ? 1 : 0,
      power: this.powers.map(({ value }) => value),
      light: currentTheme() === "light" ? 1 : 0,
      ...uniforms,
    });
    this.canvas.classList.add("ready");
    return isMoving || !isCalm;
  }

  private pick(index: number) {
    if (index !== this.picked) {
      this.picked = index;
      this.aim();
    }
  }

  private listen() {
    this.items.forEach((item, index) => {
      item.addEventListener("pointerenter", ({ pointerType }) => {
        if (pointerType === "mouse") {
          this.pick(index);
        }
      });
      item.addEventListener("focusin", () => this.pick(index));
      item.addEventListener("focusout", () => this.pick(-1));
    });
    this.list.addEventListener("pointerleave", () => this.pick(-1));
  }
}
