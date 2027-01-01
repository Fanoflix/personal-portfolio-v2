import { currentTheme } from "./theme";

export interface MediaSource {
  film?: string;
  image: string;
}

export function mediaOf({ dataset }: HTMLElement): MediaSource | null {
  const isLight = currentTheme() === "light";
  const image = (isLight && dataset.lightImage) || dataset.image;
  const film = (isLight && dataset.lightFilm) || dataset.film;
  return image ? { image, film } : null;
}

export function mediaElement({ film, image }: MediaSource) {
  if (!film) {
    const picture = new Image();
    picture.src = image;
    picture.alt = "";
    picture.decoding = "async";
    return picture;
  }
  const video = document.createElement("video");
  Object.assign(video, {
    src: film,
    poster: image,
    muted: true,
    loop: true,
    playsInline: true,
    preload: "none",
  });
  return video;
}

export const play = (video: HTMLVideoElement) => video.play().catch(() => {});
