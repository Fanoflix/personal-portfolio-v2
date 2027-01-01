import { $, isCalm } from "../dom";
import { play } from "../media";
import { Glide, Loop, smooth } from "../motion";

interface Layer {
  id: number;
  element: HTMLElement;
  slot: number;
  age: number;
}

const ZOOM = 1.25;
const GONE_AFTER = 0.9;

const presence = (distance: number, full: number, gone: number) =>
  1 - smooth((Math.abs(distance) - full) / (gone - full));

export class Reel {
  private wheel = new Glide(0);
  private layers: Layer[] = [];
  private spare = new Map<number, HTMLElement[]>();
  private slot = 0;
  private age = 0;
  private isSeen = false;
  private loop: Loop;

  constructor(
    private host: HTMLElement,
    private build: (id: number) => HTMLElement,
  ) {
    this.loop = new Loop(host, (gap) => {
      const isMoving = this.wheel.tick(gap);
      this.place();
      this.dropPassed();
      return isMoving;
    });
    new IntersectionObserver(([entry]) => {
      this.isSeen = entry.isIntersecting;
      this.playFilm();
    }).observe(host);
  }

  show(id: number, isStill: boolean) {
    const top = this.layers.at(-1);
    if (top && this.wheel.value - top.slot < -0.8) {
      this.drop(top);
      this.layers.pop();
    } else {
      this.slot++;
    }
    const element = this.spare.get(id)?.pop() ?? this.build(id);
    this.layers.push({ id, element, slot: this.slot, age: this.age });
    this.host.append(element);
    this.wheel.goal = this.slot;
    if (isStill || isCalm) {
      this.wheel.jump(this.slot);
      this.layers
        .splice(0, this.layers.length - 1)
        .forEach((layer) => this.drop(layer));
    }
    this.place();
    this.playFilm();
    requestAnimationFrame(() =>
      $(".drawing", element)?.classList.add("is-shown"),
    );
    this.loop.wake();
  }

  reset() {
    this.age++;
    this.spare.clear();
  }

  private place() {
    this.layers.forEach(({ element, slot }) => {
      const distance = this.wheel.value - slot;
      const opacity =
        distance > 0
          ? presence(distance, 0.12, 0.8)
          : presence(distance, 0.18, 0.86);
      element.style.transform = `scale(${(ZOOM ** -distance).toFixed(4)})`;
      element.style.opacity = opacity.toFixed(3);
    });
  }

  private dropPassed() {
    this.layers = this.layers.filter((layer) => {
      const isHere = this.wheel.value - layer.slot < GONE_AFTER;
      if (!isHere) {
        this.drop(layer);
      }
      return isHere;
    });
  }

  private drop({ id, element, age }: Layer) {
    element.remove();
    $<HTMLVideoElement>("video", element)?.pause();
    $(".drawing", element)?.classList.remove("is-shown");
    if (age === this.age) {
      this.spare.set(id, [...(this.spare.get(id) ?? []), element]);
    }
  }

  private playFilm() {
    this.layers.forEach(({ element, slot }) => {
      const film = $<HTMLVideoElement>("video", element);
      if (film && this.isSeen && slot === this.slot) {
        play(film);
      } else {
        film?.pause();
      }
    });
  }
}
