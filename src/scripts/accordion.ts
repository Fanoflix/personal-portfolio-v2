import { $, $$ } from "./dom";
import { Glide } from "./motion";

const host = $(".posts");
const posts = $$(".post", host);

const headOf = (post: HTMLElement) => $("button", post);

function setOpen(post: HTMLElement, isOpen: boolean) {
  post.classList.toggle("is-open", isOpen);
  headOf(post).setAttribute("aria-expanded", `${isOpen}`);
}

function glideTo(top: number) {
  const position = new Glide(scrollY);
  position.goal = top;
  let before = performance.now();
  const step = (now: number) => {
    const isMoving = position.tick(Math.max(0, now - before) / 1000);
    before = now;
    scrollTo({ top: position.value, behavior: "instant" });
    if (isMoving) {
      requestAnimationFrame(step);
    }
  };
  requestAnimationFrame(step);
}

function keepInView(post: HTMLElement, closing?: HTMLElement) {
  const isBelow = closing && posts.indexOf(closing) < posts.indexOf(post);
  const removed = isBelow ? $(".fold", closing).offsetHeight : 0;
  const top = post.getBoundingClientRect().top - removed;
  const room = parseFloat(
    getComputedStyle(document.documentElement).scrollPaddingTop,
  );
  if (top < room) {
    glideTo(scrollY + top - room);
  }
}

posts.forEach((post) =>
  headOf(post).addEventListener("click", () => {
    const open = posts.find((other) => other.matches(".is-open"));
    if (open !== post) {
      keepInView(post, open);
      setOpen(post, true);
    }
    if (open) {
      setOpen(open, false);
    }
  }),
);
