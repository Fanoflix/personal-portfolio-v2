import { $ } from "./dom";
import { playLogoOn } from "./logo";
import { currentTheme, toggleTheme } from "./theme";

const SOLID_FROM = 24;

const nav = $("nav");
const themeButton = $("[data-toggle-theme]", nav);

const showTheme = () => {
  themeButton.dataset.tip = currentTheme() === "dark" ? "Light" : "Dark";
};
const showSolid = () => nav.classList.toggle("is-solid", scrollY > SOLID_FROM);

themeButton.addEventListener("click", () => {
  toggleTheme();
  showTheme();
});
addEventListener("scroll", showSolid, { passive: true });

showTheme();
showSolid();
playLogoOn(nav, 'a[href^="/#"]', $(".logo", nav)).play();
