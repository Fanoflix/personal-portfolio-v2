import { isCalm } from "./dom";

export const EXPO_OUT = "cubic-bezier(.16, 1, .3, 1)";

export const expoOut = (share: number) =>
  share >= 1 ? 1 : 1 - 2 ** (-10 * share);

export const easeOut = (share: number) => 1 - (1 - share) ** 3;

export const smooth = (share: number) => {
  const held = Math.max(0, Math.min(1, share));
  return held * held * (3 - 2 * held);
};

export class Glide {
  value: number;
  goal: number;

  constructor(
    value: number,
    private seconds = 0.2,
  ) {
    this.value = this.goal = value;
  }

  jump(value: number) {
    this.value = this.goal = value;
  }

  tick(gap: number) {
    const left = (this.value - this.goal) * 2 ** ((-10 * gap) / this.seconds);
    const isMoving =
      !isCalm &&
      Math.abs(left) > Math.max(0.0005, Math.abs(this.goal) * 0.0002);
    this.value = isMoving ? this.goal + left : this.goal;
    return isMoving;
  }
}

export class Loop {
  private frame = 0;
  private before = 0;
  private isSeen = false;

  constructor(
    element: Element,
    private step: (gap: number) => boolean,
  ) {
    new IntersectionObserver(([entry]) => {
      this.isSeen = entry.isIntersecting;
      if (this.isSeen) {
        this.wake();
      } else {
        this.rest();
      }
    }).observe(element);
  }

  wake() {
    if (this.isSeen && !this.frame) {
      this.frame = requestAnimationFrame(this.run);
    }
  }

  queue() {
    if (this.frame) {
      cancelAnimationFrame(this.frame);
      this.frame = requestAnimationFrame(this.run);
    }
  }

  private rest() {
    cancelAnimationFrame(this.frame);
    this.frame = this.before = 0;
  }

  private run = (now: number) => {
    const gap = Math.min(0.05, (now - (this.before || now)) / 1000);
    this.before = now;
    this.frame = 0;
    if (this.step(gap) && this.isSeen) {
      this.frame = requestAnimationFrame(this.run);
    } else {
      this.before = 0;
    }
  };
}
