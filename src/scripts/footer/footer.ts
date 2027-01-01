import { $, whenNear } from "../dom";
import { Cliff } from "./cliff";
import { startClock } from "./clock";
import { Panes } from "./panes";

const footer = $("footer");
const facts = $(".facts", footer);

footer.classList.add("is-waiting");
whenNear(facts, () => footer.classList.remove("is-waiting"), "0px");
startClock();
Panes.create(footer);
new Cliff(footer, $<HTMLCanvasElement>(".dawn", footer));
