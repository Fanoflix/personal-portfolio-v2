import { $ } from "../dom";

const ZONE = "Asia/Karachi";
const REFRESH = 15_000;
const HOUR = 3_600_000;

function hoursApart(now: Date) {
  const mine = new Date(now.toLocaleString("en-US", { timeZone: ZONE }));
  const theirs = new Date(now.toLocaleString("en-US"));
  return Math.round(((mine.getTime() - theirs.getTime()) / HOUR) * 4) / 4;
}

function clockText() {
  const now = new Date();
  const time = now.toLocaleTimeString("en-GB", {
    timeZone: ZONE,
    hour: "2-digit",
    minute: "2-digit",
  });
  const apart = hoursApart(now);
  if (!apart) {
    return `${time}, the same as yours`;
  }
  const hours = Math.abs(apart);
  const unit = hours === 1 ? "hour" : "hours";
  return `${time}, ${hours} ${unit} ${apart > 0 ? "ahead of" : "behind"} you`;
}

export function startClock(element: HTMLElement = $("footer .clock")) {
  const tick = () => {
    element.textContent = clockText();
  };
  tick();
  setInterval(tick, REFRESH);
}
