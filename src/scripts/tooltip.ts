import { EMAIL } from "@/content/site";

import { copyEmail, isCopied } from "./copy-email";
import { $, clamp, isCalm, isTouch } from "./dom";

const MARGIN = 8;
const RICH_LEAVE_DELAY = 140;

const tooltip = $(".tooltip");
const nav = $("nav");
const emailTip = $<HTMLTemplateElement>("#email-tip");

let owner: HTMLElement | null = null;
let leaving = 0;

const isRich = (element: HTMLElement) => element.dataset.tip === "mail";

function place(element: HTMLElement) {
  const box = element.getBoundingClientRect();
  const side = element.dataset.side ?? "bottom";
  const width = tooltip.offsetWidth;
  const below = nav.contains(element) ? nav.offsetHeight - 1 : box.bottom + 13;
  const top = side === "top" ? box.top - tooltip.offsetHeight - 10 : below;
  const left = clamp(
    box.left + box.width / 2 - width / 2,
    MARGIN,
    document.documentElement.clientWidth - width - MARGIN,
  );
  tooltip.style.left = `${Math.round(left)}px`;
  tooltip.style.top = `${Math.round(top)}px`;
}

function fill(element: HTMLElement) {
  if (isRich(element)) {
    tooltip.replaceChildren(emailTip.content.cloneNode(true));
    $("[data-copy-email]", tooltip).classList.toggle("is-copied", isCopied());
  } else {
    tooltip.textContent = element.dataset.tip!;
  }
}

function show(element: HTMLElement) {
  clearTimeout(leaving);
  if (owner === element) {
    return;
  }
  owner = element;
  tooltip.dataset.side = element.dataset.side ?? "bottom";
  tooltip.classList.add("is-shown");
  tooltip.classList.toggle("is-rich", isRich(element));
  fill(element);
  place(element);
  tooltip.getAnimations().forEach((animation) => animation.cancel());
  if (!isCalm) {
    tooltip.animate(
      [
        { opacity: 0, transform: "translateY(8px) scale(.95)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 150, easing: "ease-out" },
    );
  }
}

async function hide() {
  if (!owner) {
    return;
  }
  owner = null;
  if (!isCalm) {
    await tooltip
      .animate([{}, { opacity: 0, transform: "scale(.95)" }], {
        duration: 150,
        easing: "ease-out",
      })
      .finished.catch(() => {});
  }
  if (!owner) {
    tooltip.classList.remove("is-shown");
  }
}

const tipOwner = (target: EventTarget | null) =>
  (target as Element).closest<HTMLElement>("[data-tip]");

document.addEventListener("pointerover", ({ target, pointerType }) => {
  if (pointerType !== "mouse") {
    return;
  }
  const element = tipOwner(target);
  if (element) {
    show(element);
  } else if (tooltip.contains(target as Node)) {
    clearTimeout(leaving);
  } else if (owner) {
    clearTimeout(leaving);
    leaving = window.setTimeout(hide, isRich(owner) ? RICH_LEAVE_DELAY : 0);
  }
});

document.addEventListener("focusin", ({ target }) => {
  const element = target as HTMLElement;
  if (element.matches("[data-tip]:focus-visible")) {
    show(element);
  } else if (tipOwner(element) !== owner && !tooltip.contains(element)) {
    hide();
  }
});

document.addEventListener("keydown", ({ key }) => {
  if (key === "Escape") {
    hide();
  }
});

document.addEventListener("click", ({ target }) => {
  const copyButton = (target as Element).closest("[data-copy-email]");
  const element = tipOwner(target);
  if (copyButton) {
    copyEmail(EMAIL, () => {
      if (isTouch) {
        hide();
      }
    });
    if (element) {
      show(element);
    }
  } else if (isTouch && element && element !== owner) {
    show(element);
  } else if (isTouch) {
    hide();
  } else if (element && owner === element) {
    fill(element);
    place(element);
  }
});

addEventListener("scroll", hide, { passive: true });
