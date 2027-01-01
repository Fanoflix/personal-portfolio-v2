import { drawFigure } from "../extras/figures";
import { mediaElement, mediaOf } from "../media";
import { drawingMarkup } from "./drawings";

export function pictureOf(row: HTMLElement) {
  const picture = document.createElement("div");
  picture.className = "picture";
  const media = mediaOf(row);
  const { figure, drawing } = row.dataset;
  if (media) {
    picture.append(mediaElement(media));
  } else {
    const body = document.createElement("div");
    body.className = figure ? "figure" : "drawing";
    picture.append(body);
    if (figure) {
      requestAnimationFrame(() => drawFigure(figure, body));
    } else {
      body.innerHTML = drawingMarkup(drawing!);
    }
  }
  return picture;
}
