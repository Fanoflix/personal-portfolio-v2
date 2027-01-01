import { $, $$, isTouch, whenIdle } from "../dom";
import { onTheme } from "../theme";
import { type Drawing, loadDrawings, monument } from "./drawings";
import { Flare } from "./flare";
import { Guide } from "./guide";
import { HorizonLine } from "./line";
import { LOOK, type Look, roughen } from "./look";
import { Sky } from "./sky";
import { Tour } from "./tour";

const LEAVE_DELAY = 500;
const SHOWN_FOR = 1000;
const LEAST_SEEN = 0.45;

const root = $(".hero");
const rest = monument();
const line = new HorizonLine(root, $(".hero-text", root), rest, {
  open(opened, lit) {
    sky?.open(opened, lit);
    flare?.open(lit);
  },
  fog: (isThere) => flare?.fog(isThere),
  strike: (force) => flare?.strike(force),
  shift({ ground, middle }) {
    sky?.draw();
    guide.follow(ground, middle);
  },
  start: () => flare?.queue(),
  settle: () => flare?.hold(),
  ready() {
    root.classList.add("ready");
    canHover = true;
    tour.start(look);
  },
});
const sky: Sky | null = Sky.create(
  $<HTMLCanvasElement>(".sky", root),
  () => line.horizon,
);
const flare: Flare | null = Flare.create(
  root,
  $<HTMLCanvasElement>(".flare", root),
  () => line.horizon,
);

let drawings = new Map<string, Drawing>();
let word: HTMLElement | null = null;
let hovered: HTMLElement | null = null;
let look = LOOK;
let leaving = 0;
let isGuided = false;
let canHover = false;

const words = $$("[data-drawing]", root);
const home = $("[data-home]", root);
const nameOf = (element: HTMLElement) =>
  element.dataset.tip ?? element.textContent!.trim().replace(/\.$/, "");

const guide = new Guide($(".guide", root), ["Ammar", ...words.map(nameOf)], {
  canHover: () => canHover,
  show(stop) {
    tour.stop();
    visit(stop);
  },
  leave,
});
const tour = new Tour(
  $$("h1 [data-drawing]", root).length,
  (stop) => reveal(words[stop - 1] ?? null, stop > 0),
  () =>
    !document.hidden &&
    drawings.size > 0 &&
    root.getBoundingClientRect().bottom > innerHeight * LEAST_SEEN,
);

const drawnWord = (target: EventTarget | null) =>
  (target as Element | null)?.closest<HTMLElement>(
    ".hero :is([data-drawing], [data-home])",
  ) ?? null;

function show() {
  const drawing = word && drawings.get(word.dataset.drawing!);
  const shown = drawing ?? rest;
  words.forEach((each) =>
    each.classList.toggle("on", (isGuided || isTouch) && each === word),
  );
  home.classList.toggle("on", isGuided && !word);
  guide.mark(word ? words.indexOf(word) + 1 : 0);
  shown.dress(look);
  line.draw(shown);
  flare?.from(drawing ? word : null, shown);
}

function dress(next: Look) {
  look = next;
  root.style.setProperty("--hatch", `${look.hatch / 100}`);
  root.style.setProperty("--lamp", look.light);
  roughen(root, look);
  line.dress(look);
  guide.dress(look);
  sky?.dress(look);
  flare?.dress(look);
  show();
}

function open() {
  canHover = false;
  line.open();
}

function reveal(next: HTMLElement | null, byGuide: boolean) {
  clearTimeout(leaving);
  word = next === home ? null : next;
  isGuided = byGuide;
  show();
}

function visit(stop: number) {
  reveal(words[stop - 1] ?? null, true);
}

function enter(next: HTMLElement) {
  tour.stop();
  reveal(next, false);
}

function leave() {
  clearTimeout(leaving);
  if (!tour.isOn) {
    leaving = window.setTimeout(() => reveal(null, false), LEAVE_DELAY);
  }
}

function hover(next: HTMLElement | null) {
  if (next === hovered) {
    return;
  }
  hovered?.classList.remove("hovered");
  next?.classList.add("hovered");
  hovered = next;
  if (next) {
    enter(next);
  } else {
    leave();
  }
}

function point({ target, clientX, clientY, pointerType }: PointerEvent) {
  if (!canHover || pointerType !== "mouse") {
    return;
  }
  const { jolt } = line;
  hover(
    drawnWord(
      jolt ? document.elementFromPoint(clientX, clientY + jolt) : target,
    ),
  );
}

root.addEventListener("pointerover", point);
root.addEventListener("pointermove", point);
root.addEventListener("pointerleave", () => hover(null));
root.addEventListener("focusin", ({ target }) => {
  const next = drawnWord(target);
  if (next) {
    enter(next);
  }
});
root.addEventListener("focusout", ({ target }) => {
  if (drawnWord(target)) {
    leave();
  }
});

if (isTouch) {
  document.addEventListener("click", ({ target }) => {
    const next = drawnWord(target);
    if (next) {
      enter(next);
    } else if (!(target as Element).closest(".guide")) {
      leave();
    }
  });
}

onTheme(show);

dress(LOOK);
new ResizeObserver(() => {
  line.measure();
  sky?.resize();
  flare?.resize();
}).observe(root, { box: "border-box" });

whenIdle(async () => {
  drawings = await loadDrawings();
  show();
});

if (import.meta.env.DEV) {
  const { tune } = await import("./tuner");
  let last: HTMLElement | null = null;
  const goHome = () => reveal(null, false);
  tune({
    dress,
    show(what) {
      if (tour.isOn) {
        return;
      }
      flare?.point(what === "cursor");
      last = word ?? last;
      if (what !== "last") {
        goHome();
      } else if (last) {
        enter(last);
      }
    },
    release() {
      flare?.point(false);
      leave();
    },
    enter() {
      tour.stop();
      goHome();
      open();
    },
    guide() {
      goHome();
      tour.start({ ...look, tourWait: 300 });
    },
    back() {
      enter(last ?? words[0]);
      leaving = window.setTimeout(() => reveal(null, false), SHOWN_FOR);
    },
    play() {
      const at = last ? words.indexOf(last) : -1;
      last = words[(at + 1) % words.length];
      enter(last);
    },
    remember(target) {
      last = drawnWord(target) ?? last;
    },
  });
}

requestAnimationFrame(() => requestAnimationFrame(open));
