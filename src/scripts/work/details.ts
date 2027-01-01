import { $ } from "../dom";

const LONG_TITLE = 44;

function titleNode(row: HTMLElement, title: string) {
  const link = $("a", row);
  if (!link) {
    return title;
  }
  const words = title.split(" ");
  const last = words.pop()!;
  const copy = link.cloneNode(true) as HTMLElement;
  const label = $(".link-label", copy);
  const tail = $(".link-tail", copy);
  tail.replaceChildren(last, $("svg", tail));
  label.replaceChildren(words.length ? `${words.join(" ")} ` : "", tail);
  return copy;
}

export function detailsOf(row: HTMLElement) {
  const [title, ...rest] = $(".name", row).textContent!.trim().split(" — ");
  const header = document.createElement("header");
  header.append(
    $(".when", row).cloneNode(true),
    $(".kind", row).cloneNode(true),
  );
  const heading = document.createElement("h3");
  heading.classList.toggle("is-long", title.length > LONG_TITLE);
  heading.append(titleNode(row, title));
  const details: Node[] = [header, heading];
  if (rest.length) {
    const line = document.createElement("p");
    line.textContent = rest.join(" — ");
    details.push(line);
  }
  details.push($(".tags", row).cloneNode(true));
  return details;
}
