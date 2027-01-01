import { $, $$ } from "../dom";
import { LOOK, type Look } from "./look";

interface Hooks {
  dress: (look: Look) => void;
  show: (what: string) => void;
  play: () => void;
  back: () => void;
  enter: () => void;
  guide: () => void;
  release: () => void;
  remember: (target: EventTarget | null) => void;
}

const KEY = "hero-look";
const SHUT_KEY = "hero-tuner-shut";
const NARROW = 900;

const saved = (key: string) => JSON.parse(localStorage.getItem(key) ?? "null");

function rememberShut(panel: HTMLDetailsElement) {
  const parts = [panel, ...$$<HTMLDetailsElement>("details", panel)];
  const shut: string[] =
    saved(SHUT_KEY) ?? (innerWidth < NARROW ? [panel.dataset.part] : []);
  parts.forEach((part) => {
    part.open = !shut.includes(part.dataset.part!);
    part.addEventListener("toggle", () => {
      const names = parts.filter(({ open }) => !open);
      const value = names.map(({ dataset }) => dataset.part);
      localStorage.setItem(SHUT_KEY, JSON.stringify(value));
    });
  });
  panel.style.visibility = "";
}

export function tune(hooks: Hooks) {
  const { dress, show, release, remember } = hooks;
  const panel = $<HTMLDetailsElement>(".tuner");
  const form = $<HTMLFormElement>("form", panel);
  const inputs = $$<HTMLInputElement>("input", form);
  const look = { ...LOOK, ...saved(KEY)?.look } as Look;

  const hero = $(".hero");
  const apply = () => {
    dress({ ...look });
    hero.style.setProperty("--text-gap", `${look.gap}px`);
  };

  const print = ({ type, value, dataset, parentElement }: HTMLInputElement) => {
    if (type === "range") {
      $("output", parentElement!).textContent = `${value}${dataset.unit}`;
    }
  };

  const read = ({ name, type, value, checked }: HTMLInputElement) => {
    if (type === "radio") {
      return checked ? { [name]: value } : {};
    }
    if (type === "range") {
      return { [name]: Number(value) };
    }
    return { [name]: type === "checkbox" ? Number(checked) : value };
  };

  const fill = () =>
    inputs.forEach((input) => {
      const value = look[input.name as keyof Look];
      if (input.type === "radio") {
        input.checked = input.value === value;
      } else {
        input.value = `${value}`;
        input.checked = Number(value) > 0;
      }
      print(input);
    });

  const keep = (input: HTMLInputElement) => {
    Object.assign(look, read(input));
    print(input);
    apply();
    localStorage.setItem(KEY, JSON.stringify({ look }));
  };

  inputs.forEach((input) => {
    const part = input.closest<HTMLElement>("[data-show]")!;
    const { show: what, plays } = part.dataset;
    const replay = hooks[plays as "play" | "back" | "enter" | "guide"];
    if (plays && input.type !== "range") {
      input.addEventListener("click", () => {
        keep(input);
        replay();
      });
    }
    if (input.type !== "radio") {
      input.parentElement!.addEventListener("pointerenter", () => show(what!));
    }
    input.addEventListener("input", () => {
      keep(input);
      if (input.type !== "radio") {
        show(what!);
      }
    });
    if (plays && input.type === "range") {
      input.addEventListener("change", replay);
    }
  });
  form.addEventListener("reset", (event) => {
    event.preventDefault();
    Object.assign(look, LOOK);
    localStorage.removeItem(KEY);
    fill();
    apply();
  });
  panel.addEventListener("click", (event) => event.stopPropagation());
  panel.addEventListener("pointerleave", ({ buttons }) => {
    if (!buttons) {
      release();
    }
  });
  addEventListener("pointerup", ({ target }) => {
    if (!panel.contains(target as Node)) {
      release();
    }
  });
  document.addEventListener("pointerover", ({ target }) => remember(target));

  rememberShut(panel);
  fill();
  apply();
}
