# ammarnasir.com

My personal site. It's live at [www.ammarnasir.com](https://www.ammarnasir.com/).

![A sword stuck in the ground next to the words Ammar, Software Engineer](public/link-preview.jpg)

## What's on it

- **Hero:** a sword falls from the sky and cracks the ground. Hover the words to see a drawing for each one. When you leave, the sword comes back and cuts the drawing in two.
- **Experience and work:** where I've worked and what I built there, in a table with a preview on the side.
- **Extras:** things I've made for fun.
- **React Query quiz:** 45 questions at [/learn/react-query](https://www.ammarnasir.com/learn/react-query).

## Run it

You need Node 24 and Yarn 4.

```sh
yarn install
yarn dev
```

Then open http://portfolio.localhost:5000.

| Command        | What it does                                   |
| -------------- | ---------------------------------------------- |
| `yarn build`   | Checks the types and builds the site to `dist` |
| `yarn preview` | Serves the built site on the same address      |
| `yarn lint`    | Runs ESLint and Prettier                       |
| `yarn format`  | Fixes what they can fix                        |

## How it's built

[Astro](https://astro.build/) and TypeScript. There's no React or Tailwind, and every page is plain HTML by the time it reaches the browser.

The drawings in the hero are SVG. The light, fog and dust behind them are WebGL.

| Folder               | What's in it                                        |
| -------------------- | --------------------------------------------------- |
| `src/content`        | All the text: work, projects, links, quiz questions |
| `src/components`     | One file per section of the page                    |
| `src/scripts/hero`   | The sword, the drawings, the light and the fog      |
| `src/scripts/footer` | The footer                                          |
| `src/assets`         | Pictures, videos and the lines of every drawing     |
| `nostalgia`          | Pictures of how the site used to look               |

In development there's a settings bar on the right that changes the hero live. Its starting values are in `src/scripts/hero/look.ts`.

## How it used to look

The version before this one is in [nostalgia/original-version](nostalgia/original-version).
