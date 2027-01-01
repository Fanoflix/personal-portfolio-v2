import { isTouch } from "../dom";
import { Glide } from "../motion";
import type { Horizon } from "./line";
import { leanOf, type Look, slope } from "./look";

export const CURSOR = `
uniform vec3 pointer;
uniform vec2 cursorRoot;
uniform vec4 cursor;
float brim(float x) { return .5 + .5 * clamp(x * (1.5 - .5 * x * x), -1., 1.); }
float cursorShade(vec2 p) {
  if (pointer.z <= 0.) return 0.;
  float near = (cursorRoot.y - pointer.y) / max(cursorRoot.y - p.y, 1.);
  float across = cursorRoot.x + (p.x - cursorRoot.x) * near - pointer.x;
  float rise = pointer.y + clamp(across, 0., cursor.w) - p.y;
  float up = rise * length(vec2(1., (p.x - cursorRoot.x) / max(cursorRoot.y - p.y, 1.)));
  float blur = (.4 + (1.1 + max(up, 0.) * .11) * cursor.z) * near;
  float cover = brim(clamp(across / blur, -1., 1.)) - brim(clamp((across - cursor.w) / blur, -1., 1.));
  return cover * smoothstep(-1., 1., up) * exp(-max(up, 0.) / cursor.x) * pointer.z;
}`;

const SWING = 0.22;
const SNAP = 4;

const capped = (value: number, most: number) =>
  value / (1 + Math.abs(value / most) ** SNAP) ** (1 / SNAP);

export class CursorShadow {
  private held = new Glide(0);
  private centre = new Glide(0, SWING);
  private depth = new Glide(0, SWING);
  private pointer = [0, 0];

  constructor(
    private root: HTMLElement,
    private horizon: () => Horizon,
    private onMove: () => void,
  ) {
    if (!isTouch) {
      this.follow();
    }
  }

  aim({ fan }: Look) {
    const { shift, scale, drawing } = this.horizon().now;
    const depth = (drawing!.width * scale) / 2 / slope(fan);
    const centre = shift + drawing!.middle * scale;
    if (this.held.value > 0) {
      this.centre.goal = centre;
      this.depth.goal = depth;
    } else {
      this.centre.jump(centre);
      this.depth.jump(depth);
    }
  }

  tick(gap: number) {
    return [this.held, this.centre, this.depth]
      .map((glide) => glide.tick(gap))
      .some(Boolean);
  }

  uniforms(look: Look) {
    const { cursorCast, cursorDark, cursorSoft, cursorWide } = look;
    return {
      pointer: [...this.pointer, this.held.value],
      cursorRoot: this.rootOf(look),
      cursor: [cursorCast, cursorDark / 100, cursorSoft / 100, cursorWide],
    };
  }

  point(isShown: boolean) {
    const { left, base } = this.horizon();
    if (isShown) {
      this.pointer = [left - 90, base - 60];
    }
    this.held.goal = isShown ? 1 : 0;
    this.onMove();
  }

  private rootOf(look: Look) {
    const [x, y] = this.pointer;
    const floor = this.horizon().base + this.depth.value;
    const far = floor - y;
    const slant = (x - this.centre.value) / far;
    const lean = (leanOf(look) * this.depth.value) / far;
    return [x - (capped(slant, slope(look.cursorMost)) + lean) * far, floor];
  }

  private follow() {
    this.root.addEventListener("pointermove", ({ clientX, clientY }) => {
      const box = this.root.getBoundingClientRect();
      this.pointer = [clientX - box.left, clientY - box.top];
      this.held.goal = this.pointer[1] < this.horizon().base ? 1 : 0;
      this.onMove();
    });
    this.root.addEventListener("pointerleave", () => {
      this.held.goal = 0;
      this.onMove();
    });
  }
}
