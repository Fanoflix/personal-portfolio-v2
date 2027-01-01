import { LINKS } from "./site";

export interface Project {
  figure: string;
  name: string;
  line: string;
  tags: string[];
  link?: string;
  films?: string[];
  shots?: string[];
}

export const PROJECTS: Project[] = [
  {
    figure: "rooms",
    name: "3D meeting rooms",
    line: "A video call you walk around in. Avatars wear your webcam face.",
    tags: ["Three.js", "WebRTC"],
    films: ["needles"],
  },
  {
    figure: "rawgrid",
    name: "rawgrid",
    line: "A developer toolbox in a resizable grid",
    tags: ["React", "TypeScript"],
    link: LINKS.rawgrid,
    films: ["rawgrid"],
  },
  {
    figure: "plate",
    name: "Plate",
    line: "A todo page made for the keyboard, with a Claude Code chat that can read and change the list. I use it every day.",
    tags: ["React", "Claude Code"],
    shots: ["plate"],
  },
  {
    figure: "quests",
    name: "Side Quests",
    line: "Interactive graphics and motion experiments",
    tags: ["WebGL2", "Motion"],
    link: LINKS.sideQuests,
    shots: ["sidequests", "sq-dust-page"],
  },
  {
    figure: "dbs",
    name: "mini-local-dbs",
    line: "A small copy of the shared dev database that runs in Docker. Break it, migrate it, reset it in just over a minute.",
    tags: ["Docker", "Postgres"],
  },
  {
    figure: "notchling",
    name: "Notchling",
    line: "Know which Claude Code session needs you, right from the notch.",
    tags: ["Swift", "macOS"],
    link: "https://github.com/Fanoflix/notchling-releases/releases/latest",
    shots: ["notchling"],
  },
  {
    figure: "shortcut",
    name: "EverythingShortcut",
    line: "Click anything on your Mac without touching the mouse. Open source, I contribute.",
    tags: ["Swift", "Open Source"],
    link: "https://github.com/taishikato/everythingshortcut",
    shots: ["shortcut"],
  },
];
