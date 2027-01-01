import { clamp, isCalm, isTouch } from "../dom";
import { Painter } from "../gl";
import { Glide, Loop } from "../motion";
import { currentTheme } from "../theme";
import { CURSOR, CursorShadow } from "./cursor";
import type { Drawing } from "./drawings";
import { GROUND, groundUniforms, lowestOf } from "./ground";
import type { Layer } from "./layer";
import type { Horizon } from "./line";
import { channels, leanOf, LOOK, type Look, slope } from "./look";

const DUST_LIFE = 7;
const FLARE = `${CURSOR}${GROUND}
uniform vec2 source;
uniform vec2 target;
uniform float floorY;
uniform float base;
uniform float power;
uniform sampler2D mask;
uniform vec4 box;
uniform float shade;
uniform vec4 fall;
uniform vec3 nameFall;
uniform vec3 shadowColor;
uniform float lean;
uniform vec4 named;
uniform float written;
uniform float spread;
uniform float under;
uniform float water;
uniform float ripple;
uniform float opened;
uniform float mist;
uniform float thick;
uniform vec3 hit;
uniform float kept;
uniform float low;
uniform float middle;
uniform float reach;
uniform vec4 drops[6];
uniform vec4 lamps[2];
uniform vec3 lampColor;
uniform vec4 casts[2];
uniform vec4 castColors[2];
uniform vec3 glare;
uniform sampler2D pastMask;
uniform vec4 pastBox;
uniform float pastShade;
float fbm(vec2 p) {
  float sum = 0., size = .5;
  for (int i = 0; i < 4; i++) {
    sum += size * noise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3;
    size *= .5;
  }
  return sum / .9375;
}
vec2 rootOf(float centre, float wide) {
  float depth = wide / fall.w;
  return vec2(centre - lean * depth, base + depth);
}
float shadow(vec2 p, vec2 root) {
  vec2 foot = mix(p, root, (base - p.y) / (root.y - p.y));
  float far = length(foot - p), grain = hash(gl_FragCoord.xy), most = 0.;
  for (int i = 0; i < 28; i++) {
    float share = (float(i) + grain) / 28., gone = share * far;
    vec2 at = mix(p, foot, share), uv = (at - box.xy) / box.zw;
    if (uv.x < 0. || uv.x > 1. || uv.y < 0.) continue;
    float solid = textureLod(mask, vec2(uv.x, 1. - uv.y), log2(2. + (7. + gone * 1.2) * fall.z)).a;
    float rim = smoothstep(0., .2, min(uv.x, 1. - uv.x)) * smoothstep(0., .2, uv.y);
    bool isName = at.x > named.x - 12. && at.x < named.z + 12. && at.y > named.y - 12. && at.y < named.w + 12.;
    most = max(most, solid * rim * exp(-gone / fall.x) * (isName ? written : 1.));
  }
  return smoothstep(.04, .9, most) * shade;
}
float hush(vec2 p, vec2 root) {
  float reach = nameFall.x * 2., edge = 40. + abs(lean) * reach;
  if (written < .01 || p.x < named.x - edge || p.x > named.z + edge || p.y > named.w) return 0.;
  vec2 way = normalize(root - p);
  float grain = hash(gl_FragCoord.xy + 7.), most = 0.;
  for (int i = 0; i < 40; i++) {
    float gone = (float(i) + grain) * reach / 40.;
    vec2 at = p + way * gone;
    if (at.y > named.w + 4.) break;
    if (at.x < named.x - 6. || at.x > named.z + 6.) continue;
    vec2 uv = (at - box.xy) / box.zw;
    float solid = textureLod(mask, vec2(uv.x, 1. - uv.y), log2(1. + (1.4 + gone * .2) * nameFall.z)).a;
    most = max(most, solid * exp(-gone / nameFall.x));
  }
  return smoothstep(.05, .6, most) * written * shade * nameFall.y;
}
vec4 glance(sampler2D sheet, vec4 frame, vec2 at, float blur) {
  vec2 uv = (at - frame.xy) / frame.zw;
  if (uv.x < 0. || uv.x > 1. || uv.y < 0. || at.y > base) return vec4(0.);
  vec4 art = textureLod(sheet, vec2(uv.x, 1. - uv.y), blur);
  return vec4(art.rgb * art.a, art.a);
}
vec3 sea(vec2 p) {
  float deep = p.y - base, crest = 0.;
  vec2 push = vec2(0.);
  for (int i = 0; i < 6; i++) {
    vec4 drop = drops[i];
    if (drop.w <= 0.) continue;
    vec2 away = (p - drop.xy) * vec2(1., 2.8);
    float far = length(away), ring = far - drop.z * 130. - 4.;
    float wave = exp(-ring * ring / 420.) * cos(ring * .3);
    wave *= drop.w * exp(-drop.z * 1.5) * smoothstep(0., .06, drop.z);
    push += away / max(far, 1.) * wave;
    crest += wave;
  }
  float chop = noise(vec2(p.x * .016 + 3., deep * .13 - ripple)) - .5;
  chop += (noise(vec2(p.x * .05 - ripple * .4, deep * .34 + 7.)) - .5) * .6;
  vec2 at = vec2(p.x + chop * (1.5 + deep * .16) + push.x * 10., base - deep / .66 + push.y * 10. + chop * deep * .06);
  float blur = log2(1. + deep * .05);
  vec4 art = glance(mask, box, at, blur) * shade;
  if (pastShade > 0.) art += glance(pastMask, pastBox, at, blur) * pastShade * (1. - art.a);
  vec3 tone = pow(glare, vec3(1.5));
  float pure = max(art.r, max(art.g, art.b)) - min(art.r, min(art.g, art.b));
  float side = (p.x - middle) / reach;
  float glow = exp(-side * side * 3.4) * (.13 * exp(-deep / 12.) + .09 * exp(-deep / 52.));
  vec3 lit = tone * .72 * glow * (1. - art.a * .92) * (1. + chop * .7);
  lit += art.rgb * (.34 + .75 * pure) * exp(-deep / 80.);
  lit += tone * crest * .07 * exp(-deep / 260.);
  return max(lit, 0.) * water * opened;
}
vec3 thrown(vec2 p, float up) {
  vec3 sum = vec3(0.);
  for (int i = 0; i < 2; i++) {
    vec4 source = casts[i];
    if (source.w < .002 || source.z <= 0.) continue;
    float far = length((p - source.xy) * vec2(1., .9)) / source.z;
    if (far > 3.4) continue;
    float pool = .34 * exp(-far * 1.5) + .2 * exp(-far * far * 1.6);
    float drift = fbm(vec2(p.x, p.y + time * 9.) / 62. + fbm(p / 90. - time * .04) * 1.3);
    pool *= mix(.5, 1.35, smoothstep(.25, .8, drift)) * smoothstep(3.4, 2., far);
    sum += castColors[i].rgb * pool * source.w;
  }
  return sum * smoothstep(-1., 1., up) * smoothstep(0., base * .35, p.y) * .62;
}
float reached(float age) { return 18. + 310. * (1. - exp(-age * 3.6)) + 55. * age; }
float risen(vec2 p, float up) {
  float near = hit.y < 0. || kept > .5 ? 1. : smoothstep(40., -90., abs(p.x - hit.x) - reached(hit.y));
  if (mist >= base * 3.) return near;
  float tongue = fbm(vec2(p.x * .0075, up * .004 - time * .035));
  float top = (low + mist) * mix(.35, 1.5, smoothstep(.2, .8, tongue));
  float edge = min(18. + mist * .4, 90.);
  return near * (1. - smoothstep(top - edge, top + edge * .6, up)) * smoothstep(0., 80., low);
}
float kicked(vec2 p, float up) {
  if (hit.y < 0. || hit.z <= 0.) return 0.;
  float age = hit.y, far = abs(p.x - hit.x), front = reached(age), haze = mist * .8 * (1. - kept);
  if (far > front + 70.) return 0.;
  float behind = clamp((front - far) / front, 0., 1.);
  float tall = (12. + 74. * (1. - exp(-age * 2.6))) * mix(1., .55, behind) + haze;
  float climbed = 30. * (1. - exp(-age * 1.3)) + haze;
  vec2 q = vec2(far - front * .82, up * 1.25 - climbed) / 44. + step(hit.x, p.x) * 17.;
  float puff = smoothstep(.22, .8, fbm(q + fbm(q * .8 + age * .6) * 1.5));
  float wall = smoothstep(front + 26. + puff * 44., front - 34., far) * mix(1., .3, smoothstep(.1, .9, behind));
  float cloud = wall * (.15 + puff) * exp(-up * up / (tall * tall)) * (.5 * exp(-age * 2.1) + .5 * exp(-age * .5));
  float wide = 34. + 190. * age, high = 16. + 150. * (1. - exp(-age * 5.));
  cloud += 1.5 * (.3 + puff) * exp(-far * far / (wide * wide)) * exp(-up / high) * exp(-age * 4.6);
  return cloud * smoothstep(0., .03, age) * smoothstep(${DUST_LIFE.toFixed(1)}, ${(DUST_LIFE - 3).toFixed(1)}, age) * hit.z;
}
void main() {
  vec2 p = levelled(vec2(gl_FragCoord.x, size.y * dpr - gl_FragCoord.y) / dpr, base);
  float far = max(1., floorY - base), rise = (floorY - p.y) / far;
  float up = max(base - p.y, 0.);
  color = vec4(0.);
  vec3 mirror = p.y > base && water > 0. ? sea(p) : vec3(0.);
  float gleam = max(mirror.r, max(mirror.g, mirror.b));
  color = vec4(mirror + dither() * step(.002, gleam), gleam);
  if (rise < 0. || (up <= 0. && power * under < .002)) return;
  float along = min(rise, 1.), arch = along * (1. - along) * 4.;
  float bend = mix(along, along * along * (3. - 2. * along), .8);
  float sway = (noise(vec2(rise * 1.7 - time * .22, 4.)) - .5) * 1.4 + (noise(vec2(rise * 3.9 - time * .34, 19.)) - .5) * .6;
  float centre = mix(source.x + source.y, target.x + target.y, bend) * .5 + sway * arch * min(far * .28, 46.);
  float wide = mix(source.y - source.x, target.y - target.x, along) * .5;
  float fan = 1. + up * spread / max(wide, 30.);
  float span = wide * (1. + arch * .25) + arch * 14. + up * spread + 26. * smoothstep(0., 60., up);
  float body = exp(-pow(abs(p.x - centre) / max(span, 1.), 2.4) * 1.7);
  float a = 0.;
  if (power > .002 && body > .004) {
    vec2 q = vec2(centre + (p.x - centre) / fan, p.y + time * 16.) / 64.;
    vec2 warp = vec2(fbm(q * .9 + vec2(0., time * .07)), fbm(q * .9 + vec2(5.2, 1.3 - time * .05)));
    float fog = smoothstep(.2, .86, fbm(q + warp * 1.7));
    a = body * (.2 + .95 * fog) * mix(.16, .27, along);
    a += body * (.07 * exp(-abs(p.y - base) / 14.) + .06 * exp(-(floorY - p.y) / 16.));
    a *= smoothstep(0., clamp(far * .4, .5, 14.), floorY - p.y) * power * (up > 0. ? 1. : under);
  }
  float lit = 0.;
  for (int i = 0; i < 2 && a > 0.; i++) {
    vec2 away = p - lamps[i].xy, near = away * vec2(1., .62) / max(lamps[i].z, 1.);
    lit += exp(-dot(near, near)) * smoothstep(0., .6, -near.y) * lamps[i].w;
  }
  lit = min(lit, 1.) * shade;
  a *= (1. + 1.3 * lit) * opened * risen(p, up) * (up > 0. ? thick : 1.);
  if (up > 0.) a += kicked(p, up) * .34 * opened;
  float dark = 0.;
  if (up > 0.) {
    vec2 root = rootOf(centre, wide);
    dark = max(shadow(p, root), hush(p, root));
    float held = cursor.y * cursorShade(p) * (1. - smoothstep(.45, .95, dark));
    dark *= fall.y;
    a *= (1. + 1.4 * smoothstep(0., 30., up)) * exp(-up / 180.) * smoothstep(0., base * .5, p.y) * max(0., 1. - .9 * max(dark, held));
    dark = max(min(1., dark * .55) * exp(-up / (fall.x * 1.15)), held * .57) * opened;
  }
  a = clamp(a + dither() * step(.004, a), 0., .6);
  vec3 tint = mix(mix(vec3(1.), glare, .6 * along), lampColor, lit * .92);
  vec3 light = up > 0. ? thrown(p, up) * opened : vec3(0.);
  float shine = max(light.r, max(light.g, light.b));
  dark *= 1. - .6 * min(1., shine * 2.4);
  color = vec4(tint * a + mirror * (1. - a) + shadowColor * dark * (1. - a), max(a + dark * (1. - a), gleam));
  color = vec4(color.rgb + light + dither() * step(.004, shine), max(color.a, shine));
}`;

const SECONDS = 0.22;
const TEXT_GAP = 3;
const DROPS = 6;
const LAMP_REACH = 55;
const DROP_LIFE = 3;
const DROP_EVERY = 70;
const DUST_SETTLES = 1.1;
const DUST_TALL = 86;
const DUST_SWELLS = 2.6;
const DRIFT = 16;
const FOG_GATHERS = 9;
const FOG_STARTS_AT = 0.12;
const FOG_IS_UP = 3;
const FOG_CRAWLS = 0.3;
const STILL_STEP = 11;

interface Drop {
  x: number;
  y: number;
  age: number;
  force: number;
}

const boxOf = ({ picture, shift, scale, base, sink }: Layer) => {
  const { x, y, width, height } = picture!;
  return [
    shift + x * scale,
    base + sink + y * scale,
    width * scale,
    height * scale,
  ];
};

const signOf = ({ drawing, shift, scale, base, sink }: Layer) => {
  const [left, top, right, bottom] = drawing!.sign ?? [0, 0, 0, 0];
  return [
    shift + left * scale,
    base + sink + top * scale,
    shift + right * scale,
    base + sink + bottom * scale,
  ];
};

export class Flare {
  private places = Array.from({ length: 5 }, () => new Glide(0, SECONDS));
  private power = new Glide(0, SECONDS);
  private drawing: Drawing | null = null;
  private hung = new Map<string, string>();
  private under = new Glide(0, SECONDS);
  private look: Look = LOOK;
  private opened = 0;
  private ripple = 0;
  private drops: Drop[] = [];
  private word: HTMLElement | null = null;
  private loop: Loop;
  private shade: CursorShadow;
  private age = 0;
  private isFoggy = false;
  private mist = 0;
  private foggy = 0;
  private thick = new Glide(1, SECONDS);
  private hit = { age: -1, force: 1, isKept: false };
  private isHeld = false;
  private holding = 0;

  private constructor(
    private painter: Painter,
    private canvas: HTMLCanvasElement,
    private root: HTMLElement,
    private horizon: () => Horizon,
  ) {
    this.loop = new Loop(root, (gap) => !isTouch && this.draw(gap));
    this.shade = new CursorShadow(root, horizon, () => this.wake());
    if (!isCalm && !isTouch) {
      this.stirWithPointer();
    }
  }

  static create(
    root: HTMLElement,
    canvas: HTMLCanvasElement,
    horizon: () => Horizon,
  ) {
    const painter = Painter.create(canvas, FLARE, 1);
    return painter && new Flare(painter, canvas, root, horizon);
  }

  resize() {
    this.painter.resize();
    this.aim();
    this.refresh();
  }

  from(word: HTMLElement | null, drawing: Drawing) {
    const { now, past } = this.horizon();
    this.word = word;
    this.hang("mask", now);
    this.hang("pastMask", past);
    if (drawing !== this.drawing) {
      this.drawing = drawing;
      this.splash();
    }
    this.aim();
    this.wake();
  }

  private hang(name: string, layer: Layer | null) {
    const picture = layer?.picture;
    if (!picture) {
      return;
    }
    const key = `${picture.id} ${picture.version}`;
    if (this.hung.get(name) !== key) {
      this.hung.set(name, key);
      this.painter.texture(name, picture.canvas, { hasMips: true });
    }
  }

  dress(look: Look) {
    this.look = look;
    this.shade.aim(look);
    this.wake();
  }

  open(share: number) {
    if (!this.opened && share) {
      this.splash(2.4);
    }
    this.opened = share;
    this.refresh();
    this.wake();
  }

  fog(isThere: boolean) {
    if (isTouch) {
      this.lift();
      return;
    }
    if (isThere && this.isFoggy) {
      return;
    }
    this.isFoggy = isThere;
    this.hit.age = -1;
    this.mist = isThere && isCalm ? Infinity : 0;
    this.foggy = 0;
    this.refresh();
    this.wake();
  }

  queue() {
    this.loop.queue();
  }

  hold() {
    if (!isTouch) {
      return;
    }
    cancelAnimationFrame(this.holding);
    this.holding = requestAnimationFrame(() => {
      this.aim();
      const { power, under, thick, places } = this;
      [power, under, thick, ...places].forEach((glide) =>
        glide.jump(glide.goal),
      );
      this.isFoggy = this.isHeld = true;
      this.mist = Infinity;
      this.age += STILL_STEP;
      this.draw(0);
      this.canvas.style.opacity = "1";
    });
  }

  private lift() {
    cancelAnimationFrame(this.holding);
    this.isHeld = false;
    this.canvas.style.opacity = "0";
  }

  private wake() {
    if (!isTouch) {
      this.loop.wake();
    } else if (this.isHeld) {
      this.hold();
    }
  }

  private refresh() {
    if (!isTouch) {
      this.draw(0);
    }
  }

  strike(force: number) {
    if (isTouch) {
      return;
    }
    const isKept = this.isFoggy;
    if (isCalm || currentTheme() === "light") {
      this.fog(true);
      return;
    }
    this.fog(true);
    this.hit = { age: 0, force, isKept };
    if (!isKept) {
      this.foggy = -DUST_SETTLES;
    }
  }

  point(isShown: boolean) {
    this.shade.point(isShown);
  }

  private splash(force = 1.3) {
    const { left, right, base } = this.horizon();
    this.drop((left + right) / 2, base + 2, force);
  }

  private drop(x: number, y: number, force: number) {
    if (isCalm || isTouch) {
      return;
    }
    this.drops = [...this.drops.slice(1 - DROPS), { x, y, age: 0, force }];
    this.wake();
  }

  private stirWithPointer() {
    let last = [0, 0];
    const stir = (event: PointerEvent, least: number, force: number) => {
      const box = this.root.getBoundingClientRect();
      const x = event.clientX - box.left;
      const y = event.clientY - box.top;
      const isFar = Math.hypot(x - last[0], y - last[1]) >= least;
      if (isFar && y > this.horizon().base) {
        last = [x, y];
        this.drop(x, y, force);
      }
    };
    this.root.addEventListener("pointermove", (event) =>
      stir(event, DROP_EVERY, 0.7),
    );
    this.root.addEventListener("pointerdown", (event) => stir(event, 0, 1.3));
  }

  private get low() {
    const { age, isKept } = this.hit;
    if (!this.isFoggy) {
      return 0;
    }
    return age < 0 || isKept
      ? DUST_TALL
      : DUST_TALL * (1 - Math.exp(-DUST_SWELLS * age));
  }

  private pace() {
    const share = clamp(this.foggy / FOG_GATHERS, 0, 1);
    return FOG_STARTS_AT + (1 - FOG_STARTS_AT) * share ** 2;
  }

  private lamps() {
    const { now } = this.horizon();
    const { shift, scale, base, sink } = now;
    const lights = now.drawing!.lamps;
    return {
      lampColor: lights[0]?.rgb ?? [1, 1, 1],
      lamps: [0, 1].flatMap((i) => {
        const light = lights[i];
        return light
          ? [
              shift + light.x * scale,
              base + sink + light.y * scale,
              (LAMP_REACH + light.reach) * scale,
              now.gleam,
            ]
          : [0, 0, 1, 0];
      }),
    };
  }

  private casts() {
    const { now, past } = this.horizon();
    const lit = [now, past].map((layer) => {
      const lamp = layer?.drawing?.lamps.find(({ cast }) => cast);
      if (!layer || !lamp) {
        return { place: [0, 0, 0, 0], color: [0, 0, 0, 0] };
      }
      const { shift, scale, base, sink, seen, gleam } = layer;
      return {
        place: [
          shift + lamp.x * scale,
          base + sink + lamp.y * scale,
          lamp.cast * scale,
          (seen * gleam * this.look.glow) / 100,
        ],
        color: [...lamp.rgb, 1],
      };
    });
    return {
      casts: lit.flatMap(({ place }) => place),
      castColors: lit.flatMap(({ color }) => color),
    };
  }

  private aim() {
    const { left, right, base, now } = this.horizon();
    this.shade.aim(this.look);
    this.power.goal = currentTheme() === "dark" ? 1 : 0;
    this.thick.goal = this.word ? 1 : this.look.fog / 100;
    this.under.goal =
      this.look.below && this.word && !this.word.closest("h1") ? 1 : 0;
    const box = this.root.getBoundingClientRect();
    const text = this.word?.getClientRects()[0];
    const { middle, width } = now.drawing!;
    const centre = now.shift + middle * now.scale;
    const half = (width / 2) * now.scale;
    const goals = text
      ? [
          text.left - box.left,
          text.right - box.left,
          Math.max(base + 1, text.top - box.top + TEXT_GAP),
          left,
          right,
        ]
      : [centre - half, centre + half, base + 1, centre - half, centre + half];
    const isNew = this.power.value < 0.02;
    this.places.forEach((place, index) => {
      if (isNew) {
        place.jump(goals[index]);
      } else {
        place.goal = goals[index];
      }
    });
  }

  private draw(gap: number) {
    if (currentTheme() === "light") {
      return false;
    }
    const { look } = this;
    const { speed, spread, water } = look;
    const flow = (gap * speed * this.pace()) / 100;
    this.age += flow;
    if (this.isFoggy) {
      this.foggy += gap;
    }
    if (this.foggy > 0) {
      this.mist += Math.max(flow, gap * FOG_CRAWLS) * DRIFT;
    }
    if (this.hit.age >= 0) {
      this.hit.age += gap;
    }
    if (this.hit.age > DUST_LIFE) {
      this.hit.age = -1;
    }
    this.drops.forEach((drop) => {
      drop.age += gap;
    });
    this.drops = this.drops.filter(({ age }) => age < DROP_LIFE);
    const isShading = this.shade.tick(gap);
    const isGliding = [this.power, this.under, this.thick, ...this.places]
      .map((glide) => glide.tick(gap))
      .some(Boolean);
    const stir = this.drops.map(({ age }) => 1 - age / DROP_LIFE);
    this.ripple += gap * 0.5 * clamp(Math.max(this.power.value, ...stir), 0, 1);
    const [from, to, floor, left, right] = this.places.map(
      ({ value }) => value,
    );
    const { base, middle, reach, now, past, ground } = this.horizon();
    this.hang("mask", now);
    const isDeep = look.water > 0 || this.under.value > 0;
    const uniforms = {
      time: this.age + 20,
      source: [from, to],
      target: [left, right],
      floorY: floor,
      base,
      middle,
      reach,
      power: this.power.value,
      under: this.under.value,
      water: water / 100,
      ripple: this.ripple,
      opened: this.opened,
      mist: Math.min(this.mist, base * FOG_IS_UP),
      thick: this.thick.value,
      low: this.low,
      hit: [ground.x, this.hit.age, (look.dust / 100) * this.hit.force],
      kept: Number(this.hit.isKept),
      ...groundUniforms(ground),
      box: boxOf(now),
      shade: now.seen,
      named: signOf(now),
      written: now.drawing!.sign ? now.written : 0,
      pastBox: past ? boxOf(past) : [0, 0, 1, 1],
      pastShade: past?.seen ?? 0,
      glare: channels(look.light),
      fall: [look.cast, look.dark / 100, look.soft / 100, slope(look.fan)],
      nameFall: [look.nameCast, look.nameDark / 100, look.nameSoft / 100],
      shadowColor: channels(look.shadow),
      lean: leanOf(look),
      ...this.lamps(),
      ...this.casts(),
      ...this.shade.uniforms(look),
      spread: slope(spread),
      drops: Array.from({ length: DROPS }, (_, i) => {
        const drop = this.drops[i];
        return drop ? [drop.x, drop.y, drop.age, drop.force] : [0, 0, 0, 0];
      }).flat(),
    };
    this.painter.draw(uniforms, isDeep ? undefined : lowestOf(ground, base));
    const isBusy = isGliding || isShading || this.drops.length > 0;
    return isBusy || (!isCalm && this.power.goal > 0);
  }
}
