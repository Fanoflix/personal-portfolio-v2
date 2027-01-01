import type { ImageMetadata } from "astro";

const images = import.meta.glob<ImageMetadata>("../assets/media/*.webp", {
  eager: true,
  import: "default",
});
const films = import.meta.glob<string>("../assets/media/*.mp4", {
  eager: true,
  import: "default",
  query: "?url",
});

const imageUrl = (name: string) => images[`../assets/media/${name}.webp`]?.src;
const filmUrl = (name: string) => films[`../assets/media/${name}.mp4`];

export function shotData(name: string) {
  return {
    "data-image": imageUrl(name),
    "data-light-image": imageUrl(`${name}-light`),
  };
}

export function filmData(name: string) {
  const themed = filmUrl(name) ? name : `${name}-dark`;
  return {
    "data-film": filmUrl(themed),
    "data-image": imageUrl(themed),
    "data-light-film": filmUrl(`${name}-light`),
    "data-light-image": imageUrl(`${name}-light`),
  };
}
