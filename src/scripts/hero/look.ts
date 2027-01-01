import { $$ } from "../dom";

export const LOOK = {
  hatch: 51,
  rough: 14,
  loose: 100,
  glow: 100,
  speed: 160,
  fog: 50,
  spread: 0,
  below: 0,
  water: 0,
  light: "#b3e0ff",
  long: 116,
  bold: 2.5,
  jag: 65,
  gap: 160,
  cast: 291,
  dark: 92,
  soft: 9,
  fan: 9,
  lean: 0,
  shadow: "#000000",
  nameCast: 22,
  nameDark: 91,
  nameSoft: 0,
  cursorCast: 166,
  cursorDark: 57,
  cursorSoft: 191,
  cursorWide: 11,
  cursorMost: 11,
  change: "smoke",
  time: 410,
  lineStart: 250,
  lineTime: 580,
  lightStart: 1500,
  lightTime: 230,
  monumentStart: 1370,
  fadeTime: 30,
  holdTime: 800,
  gleamTime: 150,
  nameStart: 560,
  nameTime: 850,
  dent: 30,
  dentWide: 27,
  dentHard: 47,
  dentLoose: 90,
  swell: 9,
  flash: 102,
  dust: 250,
  rubble: 300,
  quiver: 4.4,
  shake: 20,
  guide: "arrows",
  tour: 0,
  tourWait: 1500,
  tourStay: 2000,
};

export const channels = (color: string) =>
  [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16) / 255);

export type Look = typeof LOOK;

export const slope = (degrees: number) =>
  Math.max(0.02, Math.tan((degrees * Math.PI) / 180));

export const leanOf = ({ lean }: Look) => Math.tan((lean * Math.PI) / 180);

export function roughen(root: Element, look: Look) {
  const set = (
    selector: string,
    name: string,
    valueAt: (share: number) => number,
  ) =>
    $$<SVGElement>(selector, root).forEach((element) => {
      const share = (look.rough / 100) * Number(element.dataset.size ?? 1);
      element.setAttribute(name, valueAt(share).toFixed(3));
    });
  set(".wobble", "scale", (share) => share * 13);
  set(".soften", "stdDeviation", (share) => share * 0.5);
  set(".wear", "slope", (share) => share * 6.8);
  set(".wear", "intercept", (share) => 1 - share * 3.06);
}
