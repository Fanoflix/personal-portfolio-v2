import { $, $$, isCalm, isTouch } from "../dom";
import { mediaElement, mediaOf, play } from "../media";
import { EXPO_OUT } from "../motion";
import { onTheme } from "../theme";
import { drawFigure } from "./figures";

const SOFT_EDGE = 124;
const REVEAL = 480;

const grid = $("#extras .grid");
const shots = $$(".shot", grid);

function fillShots() {
  shots.forEach((shot) => shot.replaceChildren(mediaElement(mediaOf(shot)!)));
}

class Cell {
  private shots: HTMLElement[];
  private picks: HTMLElement[];
  private at = 0;
  private turn = 1;
  private wasOpen = false;

  constructor(private element: HTMLElement) {
    this.shots = $$(".shot", element);
    this.picks = $$(".picks button", element);
    this.listen();
  }

  get isOpen() {
    return this.element.matches(".is-open");
  }

  open(event?: PointerEvent | MouseEvent) {
    this.startFrom(event);
    this.element.classList.add("is-open");
    if (this.film) {
      play(this.film);
    }
  }

  close(event?: PointerEvent | MouseEvent) {
    this.startFrom(event);
    this.element.classList.remove("is-open");
    this.film?.pause();
  }

  private get film() {
    return $<HTMLVideoElement>("video", this.element);
  }

  private startFrom(event?: PointerEvent | MouseEvent) {
    const { left, top, width, height } = this.element.getBoundingClientRect();
    const x = event ? event.clientX - left : width / 2;
    const y = event ? event.clientY - top : height / 2;
    const far = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
    const { style } = this.element;
    style.setProperty("--from-x", `${x}px`);
    style.setProperty("--from-y", `${y}px`);
    style.setProperty("--far", `${Math.ceil(far + SOFT_EDGE)}px`);
  }

  private async pick(index: number, event?: PointerEvent | MouseEvent) {
    if (index === this.at) {
      return;
    }
    this.at = index;
    this.startFrom(event);
    const next = this.shots[index];
    const turn = ++this.turn;
    next.style.zIndex = `${turn}`;
    next.classList.add("is-shown");
    this.picks.forEach((pick, i) =>
      pick.setAttribute("aria-pressed", `${i === index}`),
    );
    if (!isCalm) {
      const far = this.element.style.getPropertyValue("--far");
      await next.animate([{ "--shot-reach": "0px" }, { "--shot-reach": far }], {
        duration: REVEAL,
        easing: EXPO_OUT,
      }).finished;
    }
    if (turn === this.turn) {
      this.shots.forEach((shot) =>
        shot.classList.toggle("is-shown", shot === next),
      );
    }
  }

  private step(by: number) {
    const count = this.shots.length;
    this.pick((this.at + by + count) % count);
  }

  private listen() {
    const { element } = this;
    element.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "mouse") {
        this.open(event);
      }
    });
    element.addEventListener("pointerleave", (event) => {
      if (event.pointerType === "mouse") {
        this.close(event);
      }
    });
    element.addEventListener("focusin", () => {
      if (!element.matches(":hover")) {
        this.open();
      }
    });
    element.addEventListener("focusout", () => {
      if (!isTouch && !element.matches(":hover")) {
        this.close();
      }
    });
    element.addEventListener("keydown", ({ key }) => {
      if (key === "ArrowRight") {
        this.step(1);
      } else if (key === "ArrowLeft") {
        this.step(-1);
      }
    });
    this.picks.forEach((pick, index) => {
      pick.addEventListener("click", (event) =>
        this.pick(index, event.detail ? event : undefined),
      );
      pick.addEventListener("pointerenter", (event) => {
        if (event.pointerType === "mouse") {
          this.pick(index, event);
        }
      });
    });
    if (isTouch) {
      this.listenToTaps();
    }
  }

  private listenToTaps() {
    this.element.addEventListener("pointerdown", () => {
      this.wasOpen = this.isOpen;
    });
    this.element.addEventListener("click", (event) => {
      const target = event.target as Element;
      if (target.closest(".picks") || (this.wasOpen && target.closest("a"))) {
        return;
      }
      if (this.wasOpen) {
        this.close(event);
        return;
      }
      event.preventDefault();
      cells.filter((cell) => cell !== this).forEach((cell) => cell.close());
      this.open(event);
    });
  }
}

fillShots();
const cells = $$(".has-media", grid).map((element) => new Cell(element));
$$("[data-figure]", grid).forEach((element) =>
  drawFigure(element.dataset.figure!, element),
);
onTheme(fillShots);
