import { isCalm } from "../dom";
import type { Look } from "./look";

const RETRY = 400;

export class Tour {
  private timer = 0;

  constructor(
    private stops: number,
    private show: (stop: number) => void,
    private canPlay: () => boolean,
  ) {}

  get isOn() {
    return this.timer > 0;
  }

  start({ tour, tourWait, tourStay }: Look) {
    this.stop();
    if (tour && !isCalm) {
      this.timer = window.setTimeout(() => this.visit(1, tourStay), tourWait);
    }
  }

  stop() {
    clearTimeout(this.timer);
    this.timer = 0;
  }

  private visit(stop: number, stay: number) {
    if (!this.canPlay()) {
      this.timer = window.setTimeout(() => this.visit(stop, stay), RETRY);
      return;
    }
    const isLast = stop > this.stops;
    this.show(isLast ? 0 : stop);
    this.timer = isLast
      ? 0
      : window.setTimeout(() => this.visit(stop + 1, stay), stay);
  }
}
