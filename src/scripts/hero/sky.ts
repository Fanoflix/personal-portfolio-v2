import { isTouch } from "../dom";
import { Painter } from "../gl";
import { currentTheme, onTheme } from "../theme";
import { GROUND, groundUniforms, lowestOf } from "./ground";
import type { Horizon } from "./line";
import { channels, LOOK, type Look } from "./look";
import { paperSheet, TILE } from "./paper";
import { RIDGE_COUNT, RIDGE_STEP, ridgeStrip } from "./ridge";

export const skyShader = (ground: string, top: string, burst = "") => `${ground}
uniform sampler2D paper;
uniform sampler2D ridge;
uniform float jag;
uniform vec3 horizon;
uniform float opened;
uniform vec3 glare;
uniform float lit;
uniform float flash;
float sq(float x) { return x * x; }
vec3 lin(float r, float g, float b) { return pow(vec3(r, g, b) / 255., vec3(2.2)); }
void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * dpr - gl_FragCoord.y) / dpr;
  float under = p.y;
  p = levelled(p, horizon.y);
  vec3 sheet = texture(paper, gl_FragCoord.xy / max(1., dpr * .8) / ${TILE}.).xyz;
  float tooth = 1. - dot(vec2(sheet.x - .5, .5 - sheet.y), vec2(0., .68)) + (sheet.z - .5) * .16;
  float h = max(horizon.y - p.y, 0.);
  float side = (p.x - horizon.x) / (horizon.z * mix(.25, 1., opened));
  float wide = exp(-sq(side * 1.9)), tight = exp(-sq(side * 2.4));
  float glow = .075 * tight * exp(-h / 16.) + .070 * tight * exp(-h / 62.) + .042 * wide * exp(-h / 190.);
  float along = (p.x - horizon.x) / ${RIDGE_COUNT * RIDGE_STEP}. + .5;
  float ragged = textureLod(ridge, vec2(along, .5), log2(1. + h * .11)).r - .5;
  glow *= exp(ragged * jag * 4.2);
  ${burst}
  glow *= pow(lit, 1.8) * ${top} * clamp((horizon.y - .75 - p.y) * dpr + .5, 0., 1.);
  vec3 night = lin(3., 5., 13.) + glare * glow * tooth;
  color = vec4(pow(night, vec3(1. / 2.2)) + dither() * step(p.y, horizon.y), 1.);
}`;

const TOP = "smoothstep(0., 150., under)";
const BURST = `if (dent.w >= 0.) {
    float crest = waveAt(p.x) * .38;
    glow *= 1. + flash * (3.4 * exp(-dent.w * 7.) * exp(-sq((p.x - dent.x) / 210.)) + 2.2 * exp(-dent.w * 3.2) * exp(-sq(crest)));
  }`;

export const SKY_DENSITY = isTouch ? 1 : 1.5;
export const NIGHT = [3 / 255, 5 / 255, 13 / 255, 1];
export const linear = (color: string) =>
  channels(color).map((value) => value ** 2.2);

export function texture(painter: Painter) {
  painter.texture("paper", paperSheet(), { isTiled: true, hasMips: true });
  painter.texture("ridge", ridgeStrip(), { isTiled: true, hasMips: true });
}

export class Sky {
  private opened = 0;
  private lit = 0;
  private look: Look = LOOK;

  private constructor(
    private painter: Painter,
    private horizon: () => Horizon,
  ) {
    texture(painter);
    onTheme(() => this.draw());
  }

  static create(canvas: HTMLCanvasElement, horizon: () => Horizon) {
    const painter = Painter.create(
      canvas,
      skyShader(GROUND, TOP, BURST),
      SKY_DENSITY,
      NIGHT,
    );
    return painter && new Sky(painter, horizon);
  }

  resize() {
    this.painter.resize();
    this.draw();
  }

  open(opened: number, lit: number) {
    Object.assign(this, { opened, lit });
    this.draw();
  }

  dress(look: Look) {
    this.look = look;
    this.draw();
  }

  draw() {
    if (currentTheme() === "light") {
      return;
    }
    const { middle, base, reach, ground } = this.horizon();
    const { look } = this;
    const uniforms = {
      time: 40,
      horizon: [middle, base, reach],
      opened: this.opened,
      glare: linear(look.light),
      jag: look.jag / 100,
      lit: this.lit,
      flash: (look.flash / 100) * ground.force,
      ...groundUniforms(ground),
    };
    this.painter.draw(uniforms, lowestOf(ground, base));
  }
}
