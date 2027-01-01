import { $, $$, clamp, isCalm, whenNear } from "../dom";
import { mediaOf } from "../media";
import { EXPO_OUT } from "../motion";
import { onTheme } from "../theme";
import { detailsOf } from "./details";
import { pictureOf } from "./picture";
import { Reel } from "./reel";

type SortKey = "moment" | "project" | "category";

interface Row {
  element: HTMLElement;
  index: number;
  year: string;
  rank: number;
  sortName: string;
  search: string;
}

const KIND_ORDER = ["major", "side", "minor", "normal"];
const SWING_DELAY = 8;
const RUSHED = 120;
const RESIZE_DELAY = 80;
const BEAM_MARGIN = 40;

const work = $(".work");
const list = $(".rows", work);
const peek = $(".peek", work);
const beam = $(".beam", peek);
const details = $(".details", peek);
const input = $<HTMLInputElement>(".search input", work);
const clear = $<HTMLButtonElement>(".clear", work);
const noResults = $(".no-results", work);
const isNarrow = matchMedia("(max-width: 1099px)");
const isSmall = matchMedia("(max-width: 860px)");

const rows: Row[] = $$(".row", list).map((element, index) => ({
  element,
  index,
  year: element.dataset.year!,
  rank: KIND_ORDER.indexOf(element.dataset.kind!),
  sortName: $(".name", element).textContent!.trim().replace(/^'/, ""),
  search: element.textContent!.replace(/\s+/g, " ").toLowerCase(),
}));

const SORTS: Record<SortKey, (a: Row, b: Row) => number> = {
  moment: (a, b) => a.index - b.index,
  project: (a, b) => a.sortName.localeCompare(b.sortName),
  category: (a, b) => a.rank - b.rank || a.index - b.index,
};

const filter = {
  year: "",
  kinds: new Set<string>(),
  sort: "moment" as SortKey,
  isFlipped: false,
};

const reel = new Reel($(".reel", peek), (index) =>
  pictureOf(rows[index].element),
);

let shown = rows;
let active: Row | null = null;
let changedAt = 0;
let swings: IntersectionObserver | undefined;

const rowOf = (target: EventTarget | null) => {
  const element = (target as Element).closest(".row");
  return rows.find((row) => row.element === element);
};

const isFiltered = () =>
  Boolean(filter.year || filter.kinds.size || input.value.trim());

function matches({ element, year, search }: Row) {
  const { kinds } = filter;
  return (
    (!filter.year || year === filter.year) &&
    (!kinds.size || kinds.has(element.dataset.kind!)) &&
    input.value
      .toLowerCase()
      .split(/\s+/)
      .every((word) => search.includes(word))
  );
}

function aimBeam(isStill = false) {
  if (!active?.element.isConnected || isNarrow.matches) {
    return;
  }
  const row = active.element.getBoundingClientRect();
  const panel = peek.getBoundingClientRect();
  const middle = row.top + row.height / 2 - panel.top;
  const top = clamp(middle, BEAM_MARGIN, panel.height - BEAM_MARGIN);
  beam.classList.toggle("is-still", isStill);
  beam.style.transform = `translateY(${top}px)`;
}

function show(row: Row, isRedraw = false) {
  if (row === active && !isRedraw) {
    aimBeam();
    return;
  }
  const isHidden = isNarrow.matches && !peek.classList.contains("is-open");
  const isStill = isRedraw || !active || isHidden;
  const isRushed = performance.now() - changedAt < RUSHED;
  active?.element.classList.remove("is-active");
  row.element.classList.add("is-active");
  active = row;
  changedAt = performance.now();
  details.replaceChildren(...detailsOf(row.element));
  aimBeam();
  reel.show(row.index, isStill);
  if (!isStill && !isRushed && !isCalm) {
    details.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 150,
      easing: "ease-out",
    });
  }
}

function swingIn(element: HTMLElement, delay: number) {
  for (const cell of element.children) {
    cell.animate(
      [
        {
          opacity: 0,
          transform: "translateX(-30px) rotateY(50deg)",
          transformOrigin: "0 100%",
        },
        { opacity: 1, transform: "none", transformOrigin: "0 100%" },
      ],
      { duration: 200, delay, easing: EXPO_OUT, fill: "backwards" },
    );
  }
}

function swingWhenSeen(elements: HTMLElement[]) {
  swings?.disconnect();
  if (isCalm) {
    return;
  }
  swings = new IntersectionObserver((entries, observer) =>
    entries
      .filter((entry) => entry.isIntersecting)
      .forEach(({ target }, index) => {
        observer.unobserve(target);
        target.classList.remove("is-waiting");
        swingIn(target as HTMLElement, index * SWING_DELAY);
      }),
  );
  elements.forEach((element) => {
    element.classList.add("is-waiting");
    swings!.observe(element);
  });
}

function showControls() {
  $$("[data-year]", $(".filters", work)).forEach((button) =>
    button.setAttribute(
      "aria-pressed",
      `${button.dataset.year === filter.year}`,
    ),
  );
  $$("[data-kind]", $(".filters", work)).forEach((button) =>
    button.setAttribute(
      "aria-pressed",
      `${filter.kinds.has(button.dataset.kind!)}`,
    ),
  );
  $$("[data-sort]", work).forEach((button) => {
    const column = button.parentElement!;
    if (button.dataset.sort === filter.sort) {
      const order = filter.isFlipped ? "ascending" : "descending";
      column.setAttribute("aria-sort", order);
    } else {
      column.removeAttribute("aria-sort");
    }
  });
  clear.hidden = !isFiltered();
}

function draw() {
  shown = rows.filter(matches).sort(SORTS[filter.sort]);
  if (filter.isFlipped) {
    shown.reverse();
  }
  const years = new Set<string>();
  shown.forEach(({ element, year }) => {
    element.classList.toggle("is-first", !years.has(year));
    years.add(year);
  });
  list.replaceChildren(...shown.map(({ element }) => element));
  noResults.hidden = shown.length > 0;
  showControls();
  if (shown.length && !shown.includes(active!)) {
    show(shown[0]);
  }
  aimBeam();
  swingWhenSeen(shown.map(({ element }) => element));
}

function change() {
  const top = work.getBoundingClientRect().top - $("nav").offsetHeight;
  if (top < 0 && !isSmall.matches) {
    scrollTo({ top: scrollY + top, behavior: "instant" });
  }
  draw();
}

function reset() {
  filter.year = input.value = "";
  filter.kinds.clear();
  change();
}

function fitRows() {
  work.style.removeProperty("--row");
  list.replaceChildren(...rows.map(({ element }) => element));
  work.style.setProperty("--row", `${rows[0].element.offsetHeight}px`);
  list.replaceChildren(...shown.map(({ element }) => element));
}

function fitDetails() {
  const now = [...details.childNodes];
  details.style.height = "auto";
  const heights = rows.map(({ element }) => {
    details.replaceChildren(...detailsOf(element));
    return details.offsetHeight;
  });
  details.replaceChildren(...now);
  details.style.removeProperty("height");
  peek.style.setProperty("--told", `${Math.max(...heights)}px`);
}

function fit() {
  fitRows();
  fitDetails();
  aimBeam(true);
}

function press({ dataset }: HTMLElement) {
  const { year, kind, sort } = dataset;
  if (sort) {
    filter.isFlipped = filter.sort === sort && !filter.isFlipped;
    filter.sort = sort as SortKey;
  } else if (year) {
    filter.year = filter.year === year ? "" : year;
  } else if (kind && !filter.kinds.delete(kind)) {
    filter.kinds.add(kind);
  }
  change();
}

const setOpen = (isOpen: boolean) => peek.classList.toggle("is-open", isOpen);

work.addEventListener("click", (event) => {
  const button = (event.target as Element).closest("button");
  const row = rowOf(event.target);
  if (button === clear) {
    reset();
    input.focus({ preventScroll: true });
  } else if (button?.matches(".close")) {
    setOpen(false);
  } else if (button) {
    press(button);
  } else if (row && isNarrow.matches) {
    event.preventDefault();
    show(row);
    setOpen(true);
  }
});

document.addEventListener(
  "click",
  (event) => {
    const isOutside = !peek.contains(event.target as Node);
    if (isOutside && isNarrow.matches && peek.classList.contains("is-open")) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    }
  },
  { capture: true },
);

list.addEventListener("pointerover", ({ target, pointerType }) => {
  const row = rowOf(target);
  if (row && pointerType === "mouse" && !isNarrow.matches) {
    show(row);
  }
});

list.addEventListener("focusin", ({ target }) => {
  if ((target as Element).matches(".row:focus-visible")) {
    show(rowOf(target)!);
  }
});

list.addEventListener("keydown", (event) => {
  const row = rowOf(event.target);
  if (!row || event.metaKey || event.ctrlKey || event.altKey) {
    return;
  }
  const at = shown.indexOf(row);
  const moves: Record<string, number> = {
    ArrowDown: at + 1,
    j: at + 1,
    ArrowUp: at - 1,
    k: at - 1,
    Home: 0,
    End: shown.length - 1,
  };
  if (event.key in moves) {
    event.preventDefault();
    const next = shown[moves[event.key]]?.element;
    next?.focus({ preventScroll: true });
    next?.scrollIntoView({ block: "nearest", behavior: "instant" });
    aimBeam(true);
  } else if (event.key === "Enter" || event.key === "o") {
    if (isNarrow.matches) {
      show(row);
      setOpen(true);
    } else if (event.target === row.element) {
      $("a", row.element)?.click();
    }
  }
});

input.addEventListener("input", change);
input.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && isFiltered()) {
    event.preventDefault();
    reset();
  } else if (event.key === "ArrowDown" || event.key === "Enter") {
    event.preventDefault();
    shown[0]?.element.focus({ preventScroll: true });
  }
});

addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    setOpen(false);
  }
  const isTyping = (event.target as Element).closest?.("input");
  if (event.key !== "/" || event.metaKey || event.ctrlKey || isTyping) {
    return;
  }
  event.preventDefault();
  const { top, bottom } = work.getBoundingClientRect();
  if (top > innerHeight * 0.6 || bottom < 0) {
    work.scrollIntoView({ block: "start", behavior: "instant" });
  }
  input.focus({ preventScroll: true });
});

addEventListener("scroll", () => aimBeam(true), { passive: true });

onTheme(() => {
  reel.reset();
  if (active) {
    show(active, true);
  }
});

await document.fonts.load("500 15px Inter");
fit();
show(rows[0]);
swingWhenSeen(
  rows
    .map(({ element }) => element)
    .filter((element) => element.getBoundingClientRect().top > innerHeight),
);

let resizing = 0;
let width = list.offsetWidth;
new ResizeObserver(() => {
  if (list.offsetWidth !== width) {
    width = list.offsetWidth;
    clearTimeout(resizing);
    resizing = window.setTimeout(fit, RESIZE_DELAY);
  }
}).observe(list);

whenNear(work, () =>
  rows.forEach(({ element }) => {
    const media = mediaOf(element);
    if (media) {
      new Image().src = media.image;
    }
  }),
);
