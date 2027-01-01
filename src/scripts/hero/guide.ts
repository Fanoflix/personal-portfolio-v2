import { $, $$ } from "../dom";
import { carved, ribbon } from "./carve";
import type { Point } from "./drawings";
import { type Ground, groundAt } from "./ground";
import type { Look } from "./look";

interface Hooks {
  canHover: () => boolean;
  show: (stop: number) => void;
  leave: () => void;
}

const NOTCH = { width: 1.5, x: 12, top: 0, tall: 12 };
const ARROW = { width: 2.1, tip: 9, back: 21, top: 20, tall: 24 };
const SEEDS = 7;

function draw(
  button: HTMLElement,
  points: Point[],
  width: number,
  wear: number,
) {
  const [stroke] = carved([{ points }], width, wear);
  $("path", button).setAttribute(
    "d",
    ribbon(stroke.spine, stroke, () => 1),
  );
}

export class Guide {
  private notches: HTMLElement[];
  private arrows: HTMLElement[];
  private at = 0;

  constructor(
    private root: HTMLElement,
    names: string[],
    private hooks: Hooks,
  ) {
    const first = $(".notch", root);
    const rest = names.slice(1).map(() => first.cloneNode(true) as HTMLElement);
    first.after(...rest);
    this.notches = [first, ...rest];
    this.notches.forEach((notch, stop) => {
      notch.setAttribute("aria-label", names[stop]);
      notch.addEventListener("pointerenter", ({ pointerType }) => {
        if (pointerType === "mouse" && hooks.canHover()) {
          hooks.show(stop);
        }
      });
      notch.addEventListener("pointerleave", ({ pointerType }) => {
        if (pointerType === "mouse" && hooks.canHover()) {
          hooks.leave();
        }
      });
      notch.addEventListener("click", () => hooks.show(stop));
      notch.addEventListener("keydown", (event) => this.turn(event));
    });
    this.arrows = $$(".arrow", root);
    this.arrows.forEach((arrow) =>
      arrow.addEventListener("click", () =>
        this.hooks.show(this.beside(Number(arrow.dataset.step))),
      ),
    );
    this.mark(0);
  }

  dress({ guide, rough }: Look) {
    const wear = rough / 100;
    this.root.dataset.guide = guide;
    const { x, top, tall } = NOTCH;
    this.notches.forEach((notch, stop) => {
      const lean = ((stop * SEEDS) % 5) * 0.3 - 0.6;
      const line: Point[] = [
        [x, top],
        [x + lean, top + tall],
      ];
      draw(notch, line, NOTCH.width, wear);
    });
    this.arrows.forEach((arrow) => {
      const { tip, back, width } = ARROW;
      const middle = ARROW.top + ARROW.tall / 2;
      const line: Point[] = [
        [back, ARROW.top],
        [tip, middle],
        [back, ARROW.top + ARROW.tall],
      ];
      draw(arrow, line, width, wear);
    });
  }

  follow(ground: Ground, middle: number) {
    const { length } = this.notches;
    this.notches.forEach((notch, stop) => {
      const x = middle + (stop - (length - 1) / 2) * NOTCH.x * 2;
      notch.style.translate = `0 ${groundAt(x, ground).toFixed(2)}px`;
    });
  }

  mark(stop: number) {
    this.at = stop;
    this.notches.forEach((notch, index) => {
      const isOn = index === stop;
      notch.classList.toggle("on", isOn);
      notch.tabIndex = isOn ? 0 : -1;
      notch.setAttribute("aria-pressed", `${isOn}`);
    });
  }

  private beside(step: number) {
    const { length } = this.notches;
    return (this.at + step + length) % length;
  }

  private turn(event: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (step) {
      event.preventDefault();
      const stop = this.beside(step);
      this.hooks.show(stop);
      this.notches[stop].focus();
    }
  }
}
