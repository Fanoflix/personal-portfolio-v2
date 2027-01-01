import { $, clamp, mix } from "../dom";
import { Painter } from "../gl";
import type { Point } from "../hero/drawings";
import { chance } from "../hero/fray";
import { hairsAt } from "../hero/ground";
import { LOOK } from "../hero/look";
import { ridgePath } from "../hero/ridge";
import { linear, NIGHT, SKY_DENSITY, skyShader, texture } from "../hero/sky";
import { currentTheme, onTheme } from "../theme";

const SMALL = 861;
const STARTS = { small: 0.3, wide: 0.4 };
const RISE = 0.265;
const STEEPEST = 0.11;
const HARD = 0.5;
const ROUGH = 0.75;
const JAG = (LOOK.jag / 100) * ROUGH;
const FALLS = 2.6;
const CURVE = 1.15;
const SPARE = 24;
const SINKS = 64;
const LIGHT_CLIMBS = 0.25;
const LIGHT = { middle: 0.64, reach: 1.05, lit: 0.86 };
const BOLD = 2;
const LOOSE = { size: 0.4 * ROUGH, width: BOLD + 0.1 };
const BIG = { from: 1512, to: 3000, scale: 1.7 };
const LEDGE = [46, 190];
const FACE = [0.5, 0.95];
const OVER = [0, 9];
const DIP = [0, 7];
const CHIP = { every: 30, size: 7 * ROUGH };
const FACES = [
  [0.3, 0.52],
  [0.62, 0.6],
  [1, 1],
];

const SHADER = skyShader(
  `
uniform sampler2D rocks;
uniform vec4 climb;
float ground(float x) {
  return -climb.w * textureLod(rocks, vec2(x / size.x, .5), 0.).r;
}
vec2 levelled(vec2 p, float base) {
  float low = ground(p.x);
  float far = max(base + low - p.y, 0.);
  float ramp = -climb.z * ${LIGHT_CLIMBS} * pow(clamp((p.x - climb.x) / climb.y, 0., 1.), ${CURVE});
  return vec2(p.x, p.y - mix(ramp, low, exp(-far / ${SINKS}.)));
}`,
  `pow(clamp(mix(1., p.y / horizon.y, 1. / (1. - ${LIGHT_CLIMBS} * climb.z / horizon.y)), 0., 1.), ${FALLS})`,
);

interface Climb {
  start: number;
  run: number;
  rise: number;
}

function rocksOf({ start, run, rise }: Climb): Point[] {
  const points: Point[] = [
    [-SPARE, 0],
    [start, 0],
  ];
  const width = start + run;
  const grown = clamp((width - BIG.from) / (BIG.to - BIG.from), 0, 1);
  const scale = mix(1, BIG.scale, grown);
  const levelAt = (x: number) =>
    -rise * clamp((x - start) / run, 0, 1.1) ** CURVE;
  for (let x = start, seed = 3; x < width + SPARE; seed += 11) {
    const pick = ([least, most]: number[], salt: number) =>
      mix(least, most, chance(seed + salt));
    const size = mix(LEDGE[0], LEDGE[1], chance(seed) ** 1.6) * scale;
    const from = points.at(-1)![1];
    const to = levelAt(x + size * 0.7) - pick(OVER, 0.2) * scale;
    const wide = Math.max(3, (from - to) * pick(FACE, 0.4));
    FACES.forEach(([across, up]) =>
      points.push([x + wide * across, mix(from, to, up)]),
    );
    const end = levelAt(x + size * 0.7) + pick(DIP, 0.8) * scale;
    const chips = Math.round((size - wide) / (CHIP.every * scale));
    for (let i = 1; i <= chips; i++) {
      const share = (i - 0.5 + (chance(seed + i * 1.7) - 0.5) * 0.7) / chips;
      const off = (chance(seed + i * 2.3) - 0.5) * 2 * CHIP.size * scale;
      points.push([
        x + mix(wide, size, share),
        mix(to, end, share) + (i % 2 ? Math.abs(off) : -Math.abs(off) * 0.5),
      ]);
    }
    points.push([x + size, end]);
    x += size;
  }
  return points.map(([x, y]) => [x, mix(levelAt(x), y, HARD)]);
}

function heightsOn(points: Point[]) {
  let next = 1;
  return (x: number) => {
    while (next > 1 && points[next - 1][0] > x) {
      next--;
    }
    while (next < points.length - 1 && points[next][0] < x) {
      next++;
    }
    const [from, to] = [points[next - 1], points[next]];
    const share = clamp((x - from[0]) / (to[0] - from[0]), 0, 1);
    return mix(from[1], to[1], share);
  };
}

function stripOf(
  width: number,
  tallest: number,
  heightAt: (x: number) => number,
) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.min(2048, width);
  canvas.height = 1;
  const context = canvas.getContext("2d")!;
  const strip = context.createImageData(canvas.width, 1);
  for (let i = 0; i < canvas.width; i++) {
    const height = -heightAt(((i + 0.5) / canvas.width) * width);
    const value = Math.round((255 * Math.max(0, height)) / tallest);
    strip.data.set([value, value, value, 255], i * 4);
  }
  context.putImageData(strip, 0, 0);
  return canvas;
}

export class Cliff {
  private painter: Painter | null;
  private base = 0;
  private width = 0;
  private tallest = 1;
  private climb: Climb = { start: 0, run: 1, rise: 0 };

  constructor(
    private footer: HTMLElement,
    canvas: HTMLCanvasElement,
  ) {
    this.painter = Painter.create(canvas, SHADER, SKY_DENSITY, NIGHT);
    if (this.painter) {
      texture(this.painter);
    }
    const wear = $("#worn feFuncA", footer);
    wear.setAttribute("slope", `${JAG * 5}`);
    wear.setAttribute("intercept", `${1 - JAG * 2.25}`);
    onTheme(() => this.light());
    new ResizeObserver(() => this.measure()).observe(canvas);
  }

  private measure() {
    const panes = $(".panes", this.footer);
    const width = panes.clientWidth;
    const base = panes.offsetTop;
    this.painter?.resize();
    Object.assign(this, { width, base });
    const start = width * (width < SMALL ? STARTS.small : STARTS.wide);
    const run = width - start;
    this.climb = { start, run, rise: Math.min(base * RISE, run * STEEPEST) };
    this.draw();
    this.light();
    this.footer.classList.add("is-lit");
  }

  private draw() {
    const { width, base, climb } = this;
    const points = rocksOf(climb);
    const heightAt = heightsOn(points);
    const placed = points.map(([x, y]): Point => [x, base + y]);
    const rock = $(".rock", this.footer);
    const ridge = ridgePath({
      middle: width / 2,
      base,
      half: width / 2 + SPARE,
      bold: BOLD,
      jag: JAG,
      corners: points.map(([x]) => x),
      heightAt,
    });
    rock.setAttribute(
      "d",
      `M${placed.map((point) => point.join(" ")).join("L")}V${base + SPARE}H${-SPARE}Z`,
    );
    $(".rim", this.footer).setAttribute("d", ridge);
    $(".splinters", this.footer).setAttribute(
      "d",
      hairsAt(placed.slice(1), LOOSE.size, LOOSE.width),
    );
    this.tallest = Math.max(1, ...points.map(([, y]) => -y));
    this.painter?.texture("rocks", stripOf(width, this.tallest, heightAt));
  }

  private light() {
    if (currentTheme() === "light") {
      return;
    }
    const { width, base, tallest } = this;
    const { start, run, rise } = this.climb;
    this.painter?.draw(
      {
        time: 40,
        horizon: [width * LIGHT.middle, base, width * LIGHT.reach],
        opened: 1,
        glare: linear(LOOK.light),
        jag: LOOK.jag / 100,
        lit: LIGHT.lit,
        climb: [start, run, rise, tallest],
      },
      base + SPARE,
    );
  }
}
