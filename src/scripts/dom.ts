type Root = ParentNode;

export const $ = <T extends Element = HTMLElement>(
  selector: string,
  root: Root = document,
) => root.querySelector<T>(selector)!;

export const $$ = <T extends Element = HTMLElement>(
  selector: string,
  root: Root = document,
) => [...root.querySelectorAll<T>(selector)];

export const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(high, value));

export const mix = (from: number, to: number, share: number) =>
  from + (to - from) * share;

export const isTouch = matchMedia("(hover: none)").matches;

export const isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;

export function whenNear(element: Element, run: () => void, margin = "100%") {
  const watcher = new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting) {
        watcher.disconnect();
        run();
      }
    },
    { rootMargin: margin },
  );
  watcher.observe(element);
}

export const whenIdle = (run: () => void) =>
  "requestIdleCallback" in window
    ? requestIdleCallback(run)
    : setTimeout(run, 200);
