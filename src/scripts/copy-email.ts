import { $$ } from "./dom";

const SHOWN_FOR = 1600;

let clearing = 0;

const mark = (isCopied: boolean) =>
  $$("[data-copy-email]").forEach((button) =>
    button.classList.toggle("is-copied", isCopied),
  );

export const isCopied = () => clearing > 0;

export async function copyEmail(email: string, whenCleared: () => void) {
  await navigator.clipboard.writeText(email);
  clearTimeout(clearing);
  mark(true);
  clearing = window.setTimeout(() => {
    clearing = 0;
    mark(false);
    whenCleared();
  }, SHOWN_FOR);
}
