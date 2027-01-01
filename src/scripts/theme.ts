export type Theme = "dark" | "light";

type Listener = (theme: Theme) => void;

const listeners: Listener[] = [];

export const currentTheme = () =>
  document.documentElement.dataset.theme as Theme;

export const onTheme = (listener: Listener) => listeners.push(listener);

export function toggleTheme() {
  const next: Theme = currentTheme() === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  localStorage.setItem("site-theme", next);
  listeners.forEach((listener) => listener(next));
}
