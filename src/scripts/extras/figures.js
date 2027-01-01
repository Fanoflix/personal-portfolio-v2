import HL from "../../vendor/hairline-kernel.js";
import { isCalm } from "../dom";

const {
  Cam,
  circ,
  facing,
  fit,
  inject,
  mk,
  open,
  poly,
  prism,
  proj,
  put,
  r2,
  register,
  ringAt,
  rings,
  seg,
  solid,
  spring,
  stepS,
  unproj,
  clamp,
} = HL;
inject(document);

function scene(
  host,
  scale,
  pts,
  {
    view = [400, 320],
    at = [view[0] / 2, view[1] / 2],
    angle = 45,
    tilt = 0.5,
  } = {},
) {
  host.setAttribute("data-hairline", "");
  const svg = mk(
    "svg",
    { viewBox: `0 0 ${view[0]} ${view[1]}`, "aria-hidden": "true" },
    host,
  );
  const cam = Cam(angle, tilt, scale);
  fit(cam, pts, at[0], at[1]);
  const P = proj(cam),
    front = facing(cam),
    O = P(0, 0, 0);
  const group = (parent = svg) => mk("g", {}, parent);
  const shift = (el, x, y, z) => {
    const q = P(x, y, z);
    el.setAttribute(
      "transform",
      `translate(${r2(q[0] - O[0])} ${r2(q[1] - O[1])})`,
    );
    return el;
  };
  const slab = (parent, x0, y0, x1, y1, z0, z1, r = 4, b = 1) => {
    const s = solid(parent),
      [ring, inner] = rings(x0, y0, x1, y1, r, b);
    s.set = (a, c) => put(s, prism(P, front, ring, inner, a, c));
    s.set(z0, z1);
    return s;
  };
  const round = (R, x, y) =>
    circ(R, 48).map((q) => ({ ...q, u: q.u + x, v: q.v + y }));
  const tube = (parent, x, y, R, z0, z1, b = 0.8) => {
    const s = solid(parent),
      ring = round(R, x, y),
      inner = round(R - b, x, y);
    s.set = (a, c) => put(s, prism(P, front, ring, inner, a, c));
    s.set(z0, z1);
    return s;
  };
  const line = (parent, points, cls = "nf", closed = false) => {
    const el = mk("path", { class: cls }, parent);
    el.set = (next) =>
      el.setAttribute("d", (closed ? poly : open)(next.map((p) => P(...p))));
    el.set(points);
    return el;
  };
  const disc = (parent, x, y, z, R, cls = "nf") => {
    const el = mk("path", { class: cls }, parent);
    el.set = (a, b, c, rr = R) =>
      el.setAttribute("d", poly(ringAt(P, round(rr, a, b), c)));
    el.set(x, y, z);
    return el;
  };
  const local = (event) => {
    const r = svg.getBoundingClientRect(),
      k = Math.min(r.width / view[0], r.height / view[1]);
    return [
      (event.clientX - r.left - (r.width - view[0] * k) / 2) / k,
      (event.clientY - r.top - (r.height - view[1] * k) / 2) / k,
    ];
  };
  const ground = (event, z = 0) => unproj(cam, ...local(event), z);
  return { svg, P, front, group, shift, slab, tube, line, disc, ground, local };
}
const near = (host, move, leave) => {
  host.addEventListener("pointermove", move);
  host.addEventListener("pointerdown", move);
  host.addEventListener("pointerleave", leave);
};

const quick = (x) => ({ ...spring(x), quick: true });
const move = (one, gap) => {
  if (!one.quick || isCalm) {
    return stepS(one, gap);
  }
  one.x = one.t + (one.x - one.t) * 2 ** (-50 * gap);
  if (Math.abs(one.x - one.t) < 0.02) {
    one.x = one.t;
  }
  return one.x !== one.t;
};

const FIGURES = {
  rooms(host) {
    const s = scene(
      host,
      1.78,
      [
        [-70, -60, 0],
        [70, -60, 0],
        [-70, 60, 0],
        [70, 60, 0],
        [-70, -60, 66],
      ],
      { view: [400, 300], at: [198, 147] },
    );
    s.slab(s.svg, -70, -60, 70, 60, -6, 0, 8, 1.6);
    const wall = s.group();
    s.slab(wall, -70, -60, 70, -52, 0, 66, 2, 1);
    s.line(
      wall,
      [
        [-58, -52, 58],
        [58, -52, 58],
        [58, -52, 12],
        [-58, -52, 12],
      ],
      "hi",
      true,
    );
    const beams = mk("path", { class: "nf lo" }, s.svg);
    s.slab(s.svg, -40, -26, -10, -19, 0, 5, 2, 0.8);
    s.slab(s.svg, 12, -26, 42, -19, 0, 5, 2, 0.8);
    const rings2 = [0, 1, 2].map((i) =>
      s.disc(s.svg, 0, 14, 0, 9 + i * 7, i ? "nf lo" : "nf"),
    );
    const person = s.group();
    s.disc(person, 0, 0, 0, 8, "nf lo");
    s.tube(person, 0, 0, 5, 0, 17, 1);
    const head = mk("ellipse", { rx: 8.5, ry: 8.5, class: "sil hi" }, person),
      c = s.P(0, 0, 25);
    head.setAttribute("cx", c[0]);
    head.setAttribute("cy", c[1]);
    const eyes = mk("path", { class: "nf hi" }, person);
    const x = spring(26, { k: 40, c: 11 }),
      y = spring(24, { k: 40, c: 11 });
    let t = 0;
    const live = register(host, (dt) => {
      const moving = [move(x, dt), move(y, dt)].some(Boolean),
        pace = Math.hypot(x.v, y.v);
      t += dt * Math.min(1, pace / 20);
      s.shift(
        person,
        x.x,
        y.x,
        Math.abs(Math.sin(t * 9)) * Math.min(3, pace / 12),
      );
      const look = s.P(x.x + clamp(x.v, -6, 6), y.x + clamp(y.v, -6, 6), 0),
        here = s.P(x.x, y.x, 0);
      const dx = clamp((look[0] - here[0]) * 0.35, -3, 3);
      eyes.setAttribute(
        "d",
        `M${c[0] - 2.6 + dx} ${c[1] - 1}v2.4M${c[0] + 2.6 + dx} ${c[1] - 1}v2.4`,
      );
      const d = Math.hypot(x.x, y.x - 14);
      rings2.forEach((ring, i) =>
        ring.setAttribute(
          "class",
          `nf ${d < 16 + i * 7 ? "hi" : i ? "lo" : ""}`,
        ),
      );
      beams.setAttribute(
        "d",
        [
          [-58, 12],
          [58, 12],
        ]
          .map(([u, z]) => seg(s.P(u, -52, z), s.P(x.x, y.x, 20)))
          .join(""),
      );
      return moving;
    });
    near(
      host,
      (event) => {
        const [a, b] = s.ground(event);
        x.t = clamp(a, -62, 62);
        y.t = clamp(b, -40, 52);
        live.wake();
      },
      () => {
        x.t = 26;
        y.t = 24;
        live.wake();
      },
    );
  },
  rawgrid(host) {
    const s = scene(
      host,
      1.72,
      [
        [-72, -58, 0],
        [72, -58, 0],
        [-72, 58, 0],
        [72, 58, 0],
      ],
      { view: [400, 260], at: [200, 128] },
    );
    s.slab(s.svg, -72, -58, 72, 58, -6, 0, 7, 1.6);
    const cx = quick(-8),
      cy = quick(6),
      tiles = Array.from({ length: 5 }, () => ({ g: s.group(), z: quick(5) }));
    const solids = tiles.map(({ g }) => ({
      base: solid(g),
      marks: mk("path", { class: "nf" }, g),
    }));
    let at = null;
    const live = register(host, (dt) => {
      let busy = [cx, cy].map((v) => move(v, dt)).some(Boolean);
      const X = cx.x,
        Y = cy.x;
      const cells = [
        [-60, -46, X - 2, Y - 2],
        [X + 2, -46, 60, -8],
        [-60, Y + 2, X - 2, 46],
        [X + 2, -4, (X + 62) / 2, 46],
        [(X + 62) / 2 + 4, -4, 60, 46],
      ];
      cells.forEach(([a, b, c, d], i) => {
        const tile = tiles[i],
          inside = at && at[0] > a && at[0] < c && at[1] > b && at[1] < d;
        tile.z.t = inside ? 13 : 5;
        busy = move(tile.z, dt) || busy;
        const [ring, inner] = rings(a, b, c, d, 2.5, 0.8),
          z = tile.z.x;
        put(solids[i].base, prism(s.P, s.front, ring, inner, 0, z));
        solids[i].base.sil.setAttribute("class", `sil ${inside ? "hi" : ""}`);
        const rows = [];
        for (let y = b + 9; y < d - 4 && rows.length < 5; y += 8) {
          rows.push(
            seg(
              s.P(a + 6, y, z),
              s.P(
                a +
                  6 +
                  (c - a - 14) * [0.9, 0.55, 0.75, 0.4, 0.65][rows.length],
                y,
                z,
              ),
            ),
          );
        }
        solids[i].marks.setAttribute("d", rows.join(""));
        solids[i].marks.setAttribute("class", `nf ${inside ? "hi" : "lo"}`);
      });
      return busy;
    });
    near(
      host,
      (event) => {
        const [a, b] = s.ground(event);
        at = [a, b];
        cx.t = clamp(a * 0.5 - 6, -36, 22);
        cy.t = clamp(b * 0.5, -22, 26);
        live.wake();
      },
      () => {
        at = null;
        cx.t = -8;
        cy.t = 6;
        live.wake();
      },
    );
  },
  plate(host) {
    const s = scene(
      host,
      1.72,
      [
        [-50, -58, 0],
        [50, -58, 0],
        [-50, 58, 0],
        [50, 58, 0],
        [0, 0, 20],
      ],
      { view: [400, 260], at: [200, 126] },
    );
    s.slab(s.svg, -50, -58, 50, 58, -5, 0, 7, 1.4);
    const rows = [0, 1, 2, 3, 4].map((i) => {
      const g = s.group(),
        y = -50 + i * 21;
      const body = s.slab(g, -43, y, 43, y + 15, 2, 7, 3, 0.8);
      s.line(
        g,
        [
          [-37, y + 5, 7],
          [-32, y + 5, 7],
          [-32, y + 10, 7],
          [-37, y + 10, 7],
        ],
        "nf",
        true,
      );
      const text = s.line(
        g,
        [
          [-26, y + 7.5, 7],
          [12 + ((i * 13) % 22), y + 7.5, 7],
        ],
        "nf",
      );
      const tick = s.line(
        g,
        [
          [-37, y + 7, 7],
          [-35, y + 9.5, 7],
          [-31, y + 4, 7],
        ],
        "nf hi",
      );
      return {
        g,
        y,
        body,
        text,
        tick,
        z: quick(0),
        x: quick(0),
        done: i === 0,
      };
    });
    let over = -1;
    const live = register(host, (dt) =>
      rows
        .map((row, i) => {
          row.z.t = over === i ? 13 : 0;
          row.x.t = row.done ? 12 : 0;
          const busy = [move(row.z, dt), move(row.x, dt)].some(Boolean);
          s.shift(row.g, row.x.x, 0, row.z.x);
          row.tick.style.visibility = row.done ? "" : "hidden";
          row.text.setAttribute(
            "class",
            `nf ${row.done ? "lo" : over === i ? "hi" : ""}`,
          );
          row.body.sil.setAttribute("class", `sil ${over === i ? "hi" : ""}`);
          return busy;
        })
        .some(Boolean),
    );
    near(
      host,
      (event) => {
        const [a, b] = s.ground(event, 7),
          i = Math.floor((b + 50) / 21);
        const next = Math.abs(a) < 60 && i >= 0 && i < 5 ? i : -1;
        if (next !== over) {
          over = next;
          if (over >= 0) {
            rows[over].done = !rows[over].done;
          }
          live.wake();
        }
      },
      () => {
        over = -1;
        live.wake();
      },
    );
  },
  quests(host) {
    const N = 15,
      S = 8.4,
      half = ((N - 1) / 2) * S;
    const s = scene(
      host,
      1.7,
      [
        [-half, -half, 0],
        [half, -half, 0],
        [-half, half, 0],
        [half, half, 0],
        [0, 0, 26],
      ],
      { view: [400, 270], at: [200, 136] },
    );
    const lines = Array.from({ length: N * 2 }, () =>
      mk("path", { class: "nf" }, s.svg),
    );
    let source = [0, 0],
      force = spring(0.55, { k: 20, c: 9 }),
      t = 0,
      over = false;
    const px = spring(0, { k: 60, c: 14 }),
      py = spring(0, { k: 60, c: 14 });
    const h = (x, y) => {
      const d = Math.hypot(x - px.x, y - py.x);
      return Math.cos(d * 0.17 - t * 4) * Math.exp(-d * 0.028) * 19 * force.x;
    };
    const live = register(host, (dt) => {
      if (over) {
        t += dt;
      }
      const busy = [move(px, dt), move(py, dt), move(force, dt)].some(Boolean);
      for (let i = 0; i < N; i++) {
        const a = -half + i * S;
        lines[i].setAttribute(
          "d",
          open(
            Array.from({ length: 43 }, (_, k) => {
              const b = -half + (k * half) / 21;
              return s.P(a, b, h(a, b));
            }),
          ),
        );
        lines[N + i].setAttribute(
          "d",
          open(
            Array.from({ length: 43 }, (_, k) => {
              const b = -half + (k * half) / 21;
              return s.P(b, a, h(b, a));
            }),
          ),
        );
        const close = (v, c) => (over && Math.abs(v - c) < 9 ? "nf hi" : "nf");
        lines[i].setAttribute("class", close(a, px.x));
        lines[N + i].setAttribute("class", close(a, py.x));
      }
      return busy || over;
    });
    near(
      host,
      (event) => {
        source = s.ground(event);
        over = true;
        force.t = 1;
        px.t = clamp(source[0], -half, half);
        py.t = clamp(source[1], -half, half);
        live.wake();
      },
      () => {
        over = false;
        force.t = 0.55;
        live.wake();
      },
    );
  },
  dbs(host) {
    const s = scene(
      host,
      1.7,
      [
        [-70, 40, 0],
        [76, -44, 0],
        [-20, -40, 78],
        [0, 60, 0],
      ],
      { view: [400, 280], at: [188, 146] },
    );
    [0, 1, 2, 3].forEach((i) => {
      const g = s.group();
      s.tube(g, -26, 6, 38, i * 19, i * 19 + 15, 1.6);
      s.disc(g, -26, 6, i * 19 + 15, 27, "nf lo");
    });
    const cable = s.line(
      s.svg,
      [
        [6, -14, 3],
        [28, -36, 3],
        [42, -36, 3],
      ],
      "nf dash",
    );
    const small = [0, 1, 2, 3].map((i) => {
      const g = s.group();
      s.tube(g, 58, -36, 17, i * 9, i * 9 + 7, 1);
      return { g, z: quick(0), x: quick(0), y: quick(0) };
    });
    let over = false,
      t = 0;
    const live = register(host, (dt) => {
      if (over) {
        t += dt;
      }
      const broken = over && t % 2.6 < 1.3;
      const busy = small
        .map((d, i) => {
          d.z.t = broken ? 8 + i * 14 : 0;
          d.x.t = broken ? [-8, 11, -5, 9][i] : 0;
          d.y.t = broken ? [7, -6, -10, 5][i] : 0;
          const go = [move(d.z, dt), move(d.x, dt), move(d.y, dt)].some(
            Boolean,
          );
          s.shift(d.g, d.x.x, d.y.x, d.z.x);
          d.g.classList.toggle("on", over);
          return go;
        })
        .some(Boolean);
      cable.setAttribute("class", over && !broken ? "nf hi dash" : "nf dash");
      return busy || over;
    });
    near(
      host,
      () => {
        if (!over) {
          over = true;
          t = 0;
          live.wake();
        }
      },
      () => {
        over = false;
        live.wake();
      },
    );
  },
  notchling(host) {
    const s = scene(
      host,
      1.7,
      [
        [-62, -40, 0],
        [62, -40, 0],
        [-62, 44, 0],
        [62, 44, 0],
        [-62, -40, 84],
      ],
      { view: [400, 280], at: [197, 142] },
    );
    s.slab(s.svg, -62, -38, 62, 44, 0, 5, 7, 1.4);
    s.line(
      s.svg,
      [
        [-52, -26, 5],
        [52, -26, 5],
        [52, 7, 5],
        [-52, 7, 5],
      ],
      "nf lo",
      true,
    );
    for (let r = 1; r < 3; r++) {
      s.line(
        s.svg,
        [
          [-52, -26 + r * 11, 5],
          [52, -26 + r * 11, 5],
        ],
        "nf lo",
      );
    }
    for (let c = 1; c < 8; c++) {
      s.line(
        s.svg,
        [
          [-52 + c * 13, -26, 5],
          [-52 + c * 13, 7, 5],
        ],
        "nf lo",
      );
    }
    s.line(
      s.svg,
      [
        [-17, 14, 5],
        [17, 14, 5],
        [17, 38, 5],
        [-17, 38, 5],
      ],
      "nf",
      true,
    );
    s.slab(s.svg, -62, -44, 62, -39, 5, 84, 2, 1).cr.remove();
    s.line(
      s.svg,
      [
        [-57, -39, 79],
        [57, -39, 79],
        [57, -39, 11],
        [-57, -39, 11],
      ],
      "nf",
      true,
    );
    const notch = s.line(s.svg, [[0, -39, 79]], "hi", true),
      marks = mk("path", { class: "nf hi" }, s.svg);
    const w = quick(13),
      d = quick(6);
    let t = 0,
      over = false;
    const live = register(host, (dt) => {
      if (over) {
        t += dt;
      }
      const busy = [move(w, dt), move(d, dt)].some(Boolean);
      const W = w.x,
        z = 79 - d.x;
      notch.set([
        [-W, -39, 79],
        [W, -39, 79],
        [W, -39, z + 2],
        [W - 2, -39, z],
        [-W + 2, -39, z],
        [-W, -39, z + 2],
      ]);
      const rows =
        d.x > 14
          ? [0, 1, 2].map((i) =>
              seg(
                s.P(-W + 11, -39, 72 - i * 7.5),
                s.P(-W + 11 + [38, 27, 33][i] * (W / 34), -39, 72 - i * 7.5),
              ),
            )
          : [];
      const pulse = 1.6 + (over ? 0.9 * Math.abs(Math.sin(t * 4)) : 0);
      const dots = (d.x > 14 ? [72, 64.5, 57] : [76]).map((h, i) => {
        const p = s.P(-W + 6, -39, h),
          r = i ? 1.2 : pulse;
        return `M${p[0] - r} ${p[1]}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
      });
      marks.setAttribute("d", rows.concat(dots).join(""));
      return busy || over;
    });
    near(
      host,
      () => {
        over = true;
        w.t = 34;
        d.t = 29;
        live.wake();
      },
      () => {
        over = false;
        w.t = 13;
        d.t = 6;
        live.wake();
      },
    );
  },
  shortcut(host) {
    const s = scene(
      host,
      1.72,
      [
        [-52, -52, 0],
        [52, -52, 0],
        [-52, 52, 0],
        [52, 52, 0],
        [0, 0, 14],
      ],
      { view: [400, 270], at: [200, 134] },
    );
    s.slab(s.svg, -54, -54, 54, 54, -6, 0, 8, 1.6);
    const keys = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const g = s.group(),
          x = -47 + c * 24,
          y = -47 + r * 24;
        const body = s.slab(g, x, y, x + 21, y + 21, 1, 11, 4, 1.4);
        const p = s.P(x + 10.5, y + 10.5, 11),
          text = mk(
            "text",
            { x: p[0], y: p[1] + 4, "text-anchor": "middle", class: "key" },
            g,
          );
        text.textContent = "ASDFJKLEWCMPGHTY"[r * 4 + c];
        keys.push({ g, x: x + 10.5, y: y + 10.5, body, text, z: quick(0) });
      }
    }
    let at = null;
    const live = register(host, (dt) => {
      let best = -1;
      if (at) {
        keys.forEach((key, i) => {
          if (Math.abs(at[0] - key.x) < 12 && Math.abs(at[1] - key.y) < 12) {
            best = i;
          }
        });
      }
      return keys
        .map((key, i) => {
          const d = at ? Math.hypot(at[0] - key.x, at[1] - key.y) : 99;
          key.z.t = i === best ? -7 : d < 40 ? 4 * (1 - d / 40) : 0;
          const go = move(key.z, dt);
          s.shift(key.g, 0, 0, key.z.x);
          key.body.sil.setAttribute("class", `sil ${i === best ? "hi" : ""}`);
          key.text.classList.toggle("on", i === best || !at);
          return go;
        })
        .some(Boolean);
    });
    near(
      host,
      (event) => {
        at = s.ground(event, 11);
        live.wake();
      },
      () => {
        at = null;
        live.wake();
      },
    );
  },
};
export const drawFigure = (name, host) => FIGURES[name](host);
