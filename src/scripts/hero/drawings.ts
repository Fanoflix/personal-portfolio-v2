import standing from "@/assets/monument.json";

import { isCalm } from "../dom";
import { carved, ribbon } from "./carve";
import { Chain, type Hanging } from "./chain";
import type { Mark } from "./engraving";
import { FADE_STEPS, fadeAt, frayed, readRuns } from "./fray";
import { lettered, type Row } from "./lettering";
import { type Line, linesOf } from "./lines";
import type { Look } from "./look";
import { type Blade, slice } from "./slice";
import { make } from "./svg";
import { type Bit, type Scraps, wreckOf } from "./wreck";

export type Point = [x: number, y: number];

interface Hatching {
  width: number;
  opacity: number;
  path: string;
}

interface Contour {
  width: number;
  opacity: number;
  runs: string;
}

interface Part {
  path: string;
  fill?: string;
  stroke?: string;
  width?: number;
  opacity?: number;
  at?: number;
  isBolt?: boolean;
}

interface Light {
  color: string;
  x: number;
  y: number;
  reach: number;
  isWide?: boolean;
  isTight?: boolean;
  isContained?: boolean;
  cast?: number;
  spots?: number[][];
  parts: Part[];
}

interface PieceData {
  bodies: string[];
  contours: Contour[];
  hatching: Hatching[];
}

interface Lettering extends Contour {
  counts: number[];
}

interface DrawingData {
  middle: number;
  width: number;
  high: number;
  outline: number[];
  pieces: PieceData[];
  letters?: Lettering[];
  chain?: Hanging & { links: PieceData[] };
  fine?: number;
  isWhole?: boolean;
  lean?: number;
  tip?: { body: string; lines: string };
  lights: Light[];
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Picture extends Box {
  canvas: HTMLCanvasElement;
  x: number;
  y: number;
  width: number;
  height: number;
  id: string;
  version: number;
}

interface Lamp {
  x: number;
  y: number;
  reach: number;
  cast: number;
  rgb: number[];
}

export type Sign = [left: number, top: number, right: number, bottom: number];

export interface Drawing extends Pick<
  DrawingData,
  "middle" | "width" | "high"
> {
  outline: Point[];
  art: SVGGElement;
  strokes: SVGPathElement[];
  picture: Picture;
  lamps: Lamp[];
  lean: number;
  isPlanted: boolean;
  sign: Sign | null;
  chain: Chain | null;
  lines: Line[];
  cut?: number;
  wreck: (blade: Blade) => Bit[];
  shape: string;
  figure: SVGGElement;
  writing: SVGGElement;
  letters: () => string;
  write: (share: number) => void;
  dress: (look: Look) => void;
}

const ROOM = 130;
const FOOT = 25;
const FOOT_DENSITY = 2;
const RIMS = [2, 4, 6, 8];
const FOG_HEIGHT = FOOT + 8;
const FADE_STOPS = 8;
const HATCH_FADE = 1;
const LINE_FADE = 0.75;
const INK = "#d0d0d0";
const LIGHTS: Record<string, [red: number, green: number, blue: number]> = {
  ember: [255, 90, 32],
  frost: [58, 114, 255],
  blood: [255, 40, 36],
  arcane: [142, 84, 255],
  fel: [52, 224, 112],
  gold: [255, 184, 48],
  royal: [156, 84, 255],
};
const colorOf = (light: string, look: Look) =>
  light === "lamp" ? look.light : `rgb(${LIGHTS[light].join(" ")})`;

const BEATS = [2.8, 1.9, 3.7, 2.3, 4.4, 3.1];

const TINT_STOPS = [
  { at: 0, strength: 100 },
  { at: 0.35, strength: 82 },
  { at: 0.7, strength: 32 },
  { at: 1, strength: 0 },
];

function tintNode(id: string, { color, x, y, cast }: Light) {
  const area = { cx: x, cy: y, r: cast!, gradientUnits: "userSpaceOnUse" };
  return make(
    "radialGradient",
    { id, ...area },
    TINT_STOPS.map(({ at, strength }) =>
      make("stop", {
        offset: at,
        style: `stop-color: color-mix(in srgb, var(--${color}) ${strength}%, var(--soft))`,
      }),
    ),
  );
}

function lightNode(light: Light) {
  const { color, x, y, reach, isWide, isTight, spots, parts } = light;
  const filter = isTight ? "glint" : isWide ? "burn" : "bloom";
  const glows = (spots ?? [[x, y, reach, 1]]).map(
    ([cx, cy, r, strength, at = 0], i) =>
      make("circle", {
        class: "glow",
        style: `--beat: ${BEATS[i % BEATS.length]}s; --strength: ${strength}; --at: ${at}`,
        cx,
        cy,
        r,
        fill: `url(#${color})`,
      }),
  );
  const mark = ({
    path,
    fill = "none",
    stroke = "none",
    width = 1,
    opacity = 1,
    at,
  }: Part) =>
    make("path", {
      d: path,
      fill,
      stroke,
      "stroke-width": width,
      opacity,
      ...(at === undefined ? {} : { class: "rune", style: `--at: ${at}` }),
    });
  const bolts = parts.filter(({ isBolt }) => isBolt).map(mark);
  const steady = parts.filter(({ isBolt }) => !isBolt).map(mark);
  const marks = bolts.length
    ? [
        make("g", { class: "struck" }, steady),
        make("g", { class: "bolt" }, bolts),
      ]
    : steady;
  return make("g", { class: isWide ? "light wide" : "light" }, [
    make("g", { class: bolts.length ? "halo struck" : "halo" }, glows),
    make("g", { class: "marks", filter: `url(#${filter})` }, marks),
  ]);
}

function blank(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width);
  canvas.height = Math.ceil(height);
  return canvas;
}

const bodiesOf = ({ pieces }: DrawingData) =>
  pieces.flatMap(({ bodies }) => bodies);

function insideOf(data: DrawingData, { x, width }: Box) {
  const whole = blank(width * FOOT_DENSITY, FOG_HEIGHT * FOOT_DENSITY);
  const shape = whole.getContext("2d")!;
  shape.scale(FOOT_DENSITY, FOOT_DENSITY);
  shape.translate(-x, FOG_HEIGHT);
  bodiesOf(data).forEach((body) => shape.fill(new Path2D(body), "evenodd"));
  return RIMS.map((rim) => {
    const inside = blank(whole.width, whole.height);
    const context = inside.getContext("2d")!;
    const by = rim * FOOT_DENSITY;
    context.drawImage(whole, 0, 0);
    context.globalCompositeOperation = "destination-in";
    context.drawImage(whole, by, 0);
    context.drawImage(whole, -by, 0);
    context.drawImage(whole, 0, by);
    return inside;
  });
}

function fogOf({ width }: Box, most: number, insides?: HTMLCanvasElement[]) {
  const fog = blank(width * FOOT_DENSITY, FOG_HEIGHT * FOOT_DENSITY);
  const context = fog.getContext("2d")!;
  insides?.forEach((inside) => {
    context.globalCompositeOperation = "lighter";
    context.globalAlpha = 1 / insides.length;
    context.drawImage(inside, 0, 0);
  });
  context.globalAlpha = 1;
  context.globalCompositeOperation = insides ? "source-in" : "source-over";
  const from = (FOG_HEIGHT - FOOT) * FOOT_DENSITY;
  const fade = context.createLinearGradient(0, from, 0, fog.height);
  for (let i = 0; i <= FADE_STOPS; i++) {
    const share = i / FADE_STOPS;
    const eased = share * share * (3 - 2 * share);
    fade.addColorStop(share, `rgb(0 0 0 / ${eased * most})`);
  }
  context.fillStyle = fade;
  context.fillRect(0, 0, fog.width, fog.height);
  return fog;
}

function maskNode(id: string, { x, y, width, height }: Box, fog: string) {
  const area = { x, y, width, height };
  const strip = { x, y: -FOG_HEIGHT, width, height: FOG_HEIGHT };
  return make("mask", { id, maskUnits: "userSpaceOnUse", ...area }, [
    make("rect", { ...area, fill: "#fff" }),
    make("image", { ...strip, preserveAspectRatio: "none", href: fog }),
  ]);
}

function pictureOf(id: string, data: DrawingData): Picture {
  const { middle, width, high } = data;
  const box = {
    x: Math.floor(middle - width / 2) - ROOM,
    y: -Math.ceil(high) - ROOM,
    width: Math.ceil(width) + ROOM * 2,
    height: Math.ceil(high) + ROOM,
  };
  return { canvas: blank(box.width, box.height), id, version: 0, ...box };
}

interface Coat {
  marks: Mark[];
  fog: HTMLCanvasElement;
}

function layerOf({ x, y, width, height }: Box, { marks, fog }: Coat) {
  const canvas = blank(width, height);
  const context = canvas.getContext("2d")!;
  context.translate(-x, -y);
  context.fillStyle = context.strokeStyle = INK;
  marks.forEach(({ path, width, opacity, isFilled }) => {
    context.globalAlpha = Math.min(1, opacity);
    context.lineWidth = width;
    if (isFilled) {
      context.fill(new Path2D(path));
    } else {
      context.stroke(new Path2D(path));
    }
  });
  context.globalAlpha = 1;
  context.globalCompositeOperation = "destination-out";
  context.drawImage(fog, x, -FOG_HEIGHT, width, FOG_HEIGHT);
  return canvas;
}

interface Painted {
  bodies: string[];
  coats: Coat[];
}

function paint(
  picture: Picture,
  pieces: Painted[],
  lights: Light[],
  look: Look,
) {
  const context = picture.canvas.getContext("2d")!;
  context.reset();
  context.translate(-picture.x, -picture.y);
  pieces.forEach(({ bodies, coats }) => {
    bodies.forEach((body) => context.fill(new Path2D(body), "evenodd"));
    coats.forEach((coat) =>
      context.drawImage(layerOf(picture, coat), picture.x, picture.y),
    );
  });
  context.globalCompositeOperation = "source-atop";
  lights.forEach(({ color, x, y, reach, isContained, spots, parts }) => {
    const pools = isContained && spots ? spots : [[x, y, reach]];
    pools.forEach(([cx, cy, r]) => {
      const glow = context.createRadialGradient(cx, cy, 0, cx, cy, r);
      glow.addColorStop(0, colorOf(color, look));
      glow.addColorStop(1, "transparent");
      context.fillStyle = glow;
      context.fillRect(cx - r, cy - r, r * 2, r * 2);
    });
    context.fillStyle = colorOf(color, look);
    parts
      .filter(({ fill }) => fill)
      .forEach(({ path }) => context.fill(new Path2D(path)));
  });
  picture.version++;
}

const sized = (width: number, opacity: number) =>
  `--width: ${width}px; --opacity: ${opacity}`;

const partOf = ({ bodies, contours, hatching }: PieceData) => ({
  bodies,
  shades: hatching.map((shade) => ({
    ...shade,
    line: make("path", {
      d: shade.path,
      class: "hatch",
      style: sized(shade.width, shade.opacity),
    }),
  })),
  contours: contours.map(({ runs, width, opacity }) => {
    const stroke = () => make("path", { class: "contour" });
    return {
      runs: readRuns(runs),
      width,
      opacity,
      line: stroke(),
      fades: Array.from({ length: FADE_STEPS }, stroke),
      hair: make("path", { class: "hair" }),
    };
  }),
});

const bodyNode = (bodies: string[], size: string) =>
  make(
    "g",
    { filter: `url(#bend${size})` },
    bodies.map((d) => make("path", { class: "body", d })),
  );

const linkNode = (
  { bodies, contours, shades }: ReturnType<typeof partOf>,
  size: string,
) =>
  make("g", {}, [
    bodyNode(bodies, size),
    make("g", { class: "ink", filter: `url(#rough${size})` }, [
      ...contours.flatMap(({ line, fades, hair }) => [line, ...fades, hair]),
      ...shades.map(({ line }) => line),
    ]),
  ]);

function build(data: DrawingData, name: string, scraps?: Scraps): Drawing {
  const { middle, width, high, lights, fine = 1, isWhole } = data;
  const { lean = 0, tip } = data;
  const size = fine < 1 ? "-fine" : "";
  const parts = data.pieces.map(partOf);
  const links = (data.chain?.links ?? []).map(partOf);
  const contours = parts.flatMap((part) => part.contours);
  const letters = (data.letters ?? []).map(
    ({ runs, width, opacity, counts }, index) => {
      const read = readRuns(runs);
      const down = read.flatMap(({ points }) => points.map(([, y]) => y));
      const across = read.flatMap(({ points }) => points.map(([x]) => x));
      const row: Row = {
        index,
        strokes: [],
        left: Math.min(...across),
        right: Math.max(...across),
        top: Math.min(...down),
        bottom: Math.max(...down),
      };
      return {
        runs: read,
        places: counts.flatMap((count, i) =>
          Array.from({ length: count }, () => i / counts.length),
        ),
        width,
        opacity,
        index,
        row,
        shape: make("path", { class: "hair", style: sized(width, opacity) }),
      };
    },
  );
  const picture = pictureOf(name, data);
  const hatchFog = fogOf(picture, HATCH_FADE);
  const lineFog = fogOf(picture, LINE_FADE, insideOf(data, picture));
  const lines = linesOf([...contours, ...letters]);
  let bits: Bit[] | null = null;
  let engraved: Mark[] = [];
  let slicedAt = "";
  const wreck = (blade: Blade) => {
    const key = `${blade.x.toFixed()} ${blade.slope.toFixed(2)}`;
    if (!bits || key !== slicedAt) {
      slicedAt = key;
      bits = scraps
        ? wreckOf(
            { ...scraps, pieces: slice(scraps.pieces, blade) },
            engraved,
            inkOf.style,
          )
        : [];
    }
    return bits;
  };
  const wholes: string[] = [];
  let dressed = "";
  const dress = (look: Look) => {
    const { loose, rough, hatch } = look;
    const key = `${loose} ${rough} ${hatch}`;
    if (key === dressed) {
      return;
    }
    dressed = key;
    const wear = rough / 100;
    const inked = (
      { runs, width, opacity, line, fades, hair }: (typeof contours)[number],
      marks: Mark[],
    ) => {
      const shapes = frayed(
        runs,
        (loose / 100) * fine,
        wear * fine,
        width,
        isWhole,
      );
      const fill = (
        target: SVGPathElement,
        path: string,
        strength: number,
        isFilled = false,
      ) => {
        target.setAttribute("d", path);
        target.setAttribute("style", sized(width, strength));
        marks.push({ path, width, opacity: strength, isFilled });
      };
      fill(line, shapes.lines, opacity);
      fill(hair, shapes.hairs, opacity * fadeAt(FADE_STEPS, wear * fine), true);
      fades.forEach((fade, i) =>
        fill(fade, shapes.fades[i], opacity * fadeAt(i + 1, wear * fine)),
      );
    };
    const pieces = [...parts, ...links].map(({ bodies, contours, shades }) => {
      const marks: Mark[] = [];
      contours.forEach((contour) => inked(contour, marks));
      const shading = shades.map(({ path, width, opacity }) => ({
        path,
        width,
        opacity: (opacity * hatch) / 100,
      }));
      return {
        bodies,
        coats: [
          { marks, fog: lineFog },
          { marks: shading, fog: hatchFog },
        ],
      };
    });
    engraved = pieces.flatMap(({ coats }) =>
      coats.flatMap(({ marks }) => marks),
    );
    bits = null;
    const written: Mark[] = [];
    letters.forEach(({ runs, width, opacity, index, places, row, shape }) => {
      const centres = new Map(
        places.map((place) => {
          const across = runs
            .filter((_, i) => places[i] === place)
            .flatMap(({ points }) => points.map(([x]) => x));
          return [place, (Math.min(...across) + Math.max(...across)) / 2];
        }),
      );
      row.strokes = carved(runs, width, wear).map((blade, i) => ({
        ...blade,
        letter: centres.get(places[i])!,
      }));
      const path = row.strokes
        .map((stroke) => ribbon(stroke.spine, stroke, () => 1))
        .join("");
      shape.setAttribute("d", path);
      written.push({ path, width, opacity, isFilled: true });
      wholes[index] = path;
    });
    const sign = { bodies: [], coats: [{ marks: written, fog: lineFog }] };
    paint(picture, [...pieces, sign], lights, look);
  };
  const write = (share: number) =>
    letters.forEach(({ row, shape, index }) =>
      shape.setAttribute("d", share < 1 ? lettered(row, share) : wholes[index]),
    );
  const strokes = [
    ...contours.flatMap(({ line, fades }) => [line, ...fades]),
    ...parts.flatMap(({ shades }) => shades.map(({ line }) => line)),
  ];
  const caster = lights.find(({ cast }) => cast);
  const inkOf: Record<string, string> = caster
    ? { class: "ink tinted", style: `--ink: url(#${name}-tint)` }
    : { class: "ink" };
  const figures = parts.map(({ bodies, contours, shades }, index) => {
    const body = bodyNode(bodies, size);
    const lines = make("g", { mask: `url(#${name}-lines)` }, [
      ...contours.flatMap(({ line, fades }) => [line, ...fades]),
      ...contours.map(({ hair }) => hair),
    ]);
    const hatching = make(
      "g",
      { mask: `url(#${name}-hatch)` },
      shades.map(({ line }) => line),
    );
    const ink = make("g", inkOf, [
      make("g", { filter: `url(#rough${size})` }, [lines, hatching]),
      ...(index ? [] : lights.map(lightNode)),
    ]);
    return make("g", {}, [body, ink]);
  });
  const linkNodes = links.map((link) => linkNode(link, size));
  const figure = make("g", {}, [
    ...(caster ? [tintNode(`${name}-tint`, caster)] : []),
    maskNode(`${name}-lines`, picture, lineFog.toDataURL()),
    maskNode(`${name}-hatch`, picture, hatchFog.toDataURL()),
    ...figures,
    ...(tip
      ? [
          make("g", { class: "ink", filter: `url(#rough${size})` }, [
            make("path", { class: "body", d: tip.body }),
            make("path", { d: tip.lines }),
          ]),
        ]
      : []),
    ...linkNodes,
  ]);
  const writing = make(
    "g",
    { class: "ink" },
    letters.map(({ shape }) => shape),
  );
  const art = make("g", {}, [figure, writing]);
  const spots = letters.flatMap(({ runs }) =>
    runs.flatMap(({ points }) => points),
  );
  const across = spots.map(([x]) => x);
  const down = spots.map(([, y]) => y);
  const sign: Sign | null = spots.length
    ? [
        Math.min(...across),
        Math.min(...down),
        Math.max(...across),
        Math.max(...down),
      ]
    : null;
  const outline = Array.from({ length: data.outline.length / 2 }, (_, i) => [
    data.outline[i * 2],
    data.outline[i * 2 + 1],
  ]) as Point[];
  const open = lights.filter(({ isContained }) => !isContained);
  const lamps = open.map(({ color, x, y, reach, cast = 0 }) => ({
    x,
    y,
    reach,
    cast,
    rgb: LIGHTS[color].map((value) => value / 255),
  }));
  return {
    middle,
    width,
    high,
    outline,
    art,
    strokes,
    picture,
    lamps,
    lean,
    isPlanted: Boolean(tip),
    sign,
    chain:
      data.chain && !isCalm
        ? new Chain(
            data.chain,
            linkNodes,
            links.map(({ bodies }) => bodies),
          )
        : null,
    lines,
    cut: scraps?.cut,
    wreck,
    shape: bodiesOf(data).join(""),
    figure,
    writing,
    letters: () => wholes.join(""),
    write,
    dress,
  };
}

export const monument = () => build(standing, "stand");

export async function loadDrawings() {
  const [{ default: data }, { default: wrecks }] = await Promise.all([
    import("@/assets/drawings.json"),
    import("@/assets/wrecks.json"),
  ]);
  const scraps = wrecks as unknown as Record<string, Scraps>;
  return new Map(
    Object.entries(data).map(([name, drawing]) => [
      name,
      build(drawing, name, scraps[name]),
    ]),
  );
}
