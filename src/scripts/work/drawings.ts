const move = (x: number, y: number, delay = 0) =>
  ` moves" style="--x:${x}px;--y:${y}px;--delay:${delay}s`;
const rect = (
  x: number,
  y: number,
  width: number,
  height: number,
  radius = 3,
  look = "",
) =>
  `<rect class="line ${look}" x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}"/>`;
const circle = (x: number, y: number, radius: number, look = "") =>
  `<circle class="line ${look}" cx="${x}" cy="${y}" r="${radius}"/>`;
const path = (d: string, look = "open") =>
  `<path class="line ${look}" d="${d}"/>`;
const trace = (d: string, look = "open hot", delay = 0) =>
  `<path class="line ${look} traced" pathLength="1" style="--delay:${delay}s" d="${d}"/>`;
const bar = (x: number, y: number, width: number, look = "dim-fill") =>
  `<rect class="${look}" x="${x}" y="${y}" width="${width}" height="3" rx="1.5"/>`;
const group = (look: string, ...body: string[]) =>
  `<g class="${look}">${body.join("")}</g>`;
const repeat = (count: number, make: (index: number) => string) =>
  Array.from({ length: count }, (_, i) => make(i)).join("");
const page = (x: number, y: number, width = 74, height = 96, look = "") =>
  rect(x, y, width, height, 3, look) +
  repeat(5, (i) =>
    bar(
      x + 10,
      y + 14 + i * 11,
      i === 4 ? width * 0.4 : width - 20 - (i % 2) * 10,
    ),
  );

export const DRAWINGS = {
  sign:
    page(86, 26, 148, 150) +
    path("M106 146h108", "open quiet") +
    trace("M112 142c10-26 18-26 16-6s12 8 16-6 10-4 8 6 14 0 20-8 14-2 22 2") +
    group(
      move(-14, -10),
      '<path class="line hot" d="m208 128 34-40 10 8-34 40-13 5Z"/>',
    ),
  analytics:
    rect(40, 28, 240, 144, 5) +
    repeat(
      4,
      (i) =>
        circle(62, 54 + i * 30, 7, i === 1 ? "hot" : "quiet") +
        bar(78, 50 + i * 30, 54 - i * 7) +
        bar(78, 57 + i * 30, 30) +
        `<rect class="${i === 1 ? "hot-fill" : "dim-fill"}${move(0, 0)}" x="160" y="${50 + i * 30}" width="${[60, 98, 40, 72][i]}" height="8" rx="2"/>`,
    ),
  room:
    group(move(-26, -4), page(70, 58)) +
    group(move(26, -4), page(176, 58)) +
    group(move(0, -14), page(123, 44, 74, 100)) +
    path("M54 122h212l-10 52H64Z", "") +
    trace(
      "M136 148c-10 0-10 14 0 14h12M184 148c10 0 10 14 0 14h-12M146 155h28",
      "open hot",
    ),
  hub: repeat(6, (i) => {
    const x = 46 + (i % 3) * 80,
      y = 28 + Math.floor(i / 3) * 78;
    return group(
      i === 1 ? move(0, -8) : "",
      rect(x, y, 66, 62, 4, i === 1 ? "hot" : ""),
      path(
        `M${x + 10} ${y + 44}l14-16 12 12 8-8 12 12`,
        i === 1 ? "open hot" : "open quiet",
      ),
      bar(x + 10, y + 12, 26),
    );
  }),
  dropoff:
    path("M50 164h224M50 164V34", "open quiet") +
    repeat(
      9,
      (i) =>
        `<rect class="line ${i < 3 ? "hot" : ""}" x="${60 + i * 24}" y="${[46, 52, 60, 84, 96, 112, 120, 136, 142][i]}" width="14" height="${164 - [46, 52, 60, 84, 96, 112, 120, 136, 142][i]}" rx="2"/>`,
    ) +
    trace("M67 40c40 4 50 8 74 40s70 48 128 54"),
  pricing: repeat(3, (i) =>
    group(
      i === 1 ? move(0, -10) : "",
      rect(
        48 + i * 78,
        i === 1 ? 26 : 42,
        68,
        i === 1 ? 148 : 122,
        4,
        i === 1 ? "hot" : "",
      ),
      bar(60 + i * 78, i === 1 ? 44 : 58, 28),
      repeat(
        4,
        (k) =>
          path(
            `M${60 + i * 78} ${(i === 1 ? 76 : 86) + k * 16}l3 3 5-6`,
            i === 1 ? "open hot" : "open quiet",
          ) + bar(74 + i * 78, (i === 1 ? 74 : 84) + k * 16, 28),
      ),
    ),
  ),
  search:
    rect(52, 34, 216, 132, 6) +
    path("M52 66h216", "open quiet") +
    circle(72, 50, 6, "open hot") +
    path("m76 54 5 5", "open hot") +
    trace("M92 50h64", "open hot") +
    group(move(0, 24), rect(62, 76, 196, 22, 4, "hot")) +
    repeat(
      3,
      (i) => bar(74, 86 + i * 25, [90, 120, 70][i]) + bar(222, 86 + i * 25, 24),
    ),
  chat:
    rect(46, 34, 130, 50, 8) +
    bar(62, 52, 84) +
    bar(62, 63, 56) +
    rect(118, 96, 120, 42, 8, "hot") +
    bar(134, 112, 80) +
    bar(134, 122, 44) +
    group(
      move(10, -8),
      circle(262, 60, 15, "hot"),
      path("M256 60h12M263 55l5 5-5 5", "open hot"),
    ) +
    trace("M180 58h64", "open hot"),
  sidebar:
    rect(42, 30, 236, 140, 5) +
    group(
      move(10, 0),
      rect(42, 30, 66, 140, 5, "hot"),
      repeat(
        5,
        (i) =>
          circle(56, 54 + i * 22, 4, i === 1 ? "hot-fill" : "quiet") +
          bar(66, 52 + i * 22, 28),
      ),
    ) +
    rect(130, 50, 60, 44, 3, "quiet") +
    rect(202, 50, 60, 44, 3, "quiet") +
    bar(130, 112, 132) +
    bar(130, 124, 98) +
    bar(130, 136, 116),
  access:
    circle(160, 100, 22, "hot") +
    path("M152 98v-6a8 8 0 0 1 16 0v6M150 98h20v14h-20Z", "open hot") +
    [
      [64, 46],
      [256, 46],
      [64, 154],
      [256, 154],
    ]
      .map(
        ([x, y], i) =>
          circle(x, y, 15, i === 3 ? "quiet" : "") +
          (i === 3
            ? ""
            : trace(
                `M${x + (x < 160 ? 15 : -15)} ${y + (y < 100 ? 7 : -7)}L${160 + (x < 160 ? -20 : 20)} ${100 + (y < 100 ? -12 : 12)}`,
                "open hot",
                i * 0.02,
              )),
      )
      .join("") +
    path("M241 147 180 112", "open quiet"),
  signup:
    repeat(3, (i) =>
      group(
        move((i - 1) * 14, 0),
        rect(52 + i * 76, 44, 64, 104, 4, i === 1 ? "hot" : ""),
        bar(62 + i * 76, 60, 30),
        rect(62 + i * 76, 74, 44, 12, 2, "quiet"),
        rect(62 + i * 76, 92, 44, 12, 2, "quiet"),
        `<rect class="${i === 1 ? "hot-fill" : "dim-fill"}" x="${62 + i * 76}" y="122" width="44" height="12" rx="3"/>`,
      ),
    ) +
    repeat(3, (i) =>
      circle(146 + i * 14, 166, 3, i === 1 ? "hot-fill" : "dim-fill"),
    ),
  crm:
    rect(40, 30, 240, 140, 4) +
    path(
      "M40 54h240M40 78h240M40 102h240M40 126h240M40 150h240M116 30v140M196 30v140",
      "open quiet",
    ) +
    repeat(
      5,
      (i) => bar(50, 64 + i * 24, 44) + bar(126, 64 + i * 24, 38 - i * 3),
    ) +
    group(move(0, 24), rect(40, 78, 240, 24, 0, "open hot")),
  rank: repeat(4, (i) =>
    group(
      i === 0 ? move(0, 0) : "",
      `<text class="${i ? "dim-fill" : "hot-fill"}" x="56" y="${58 + i * 34}" font-size="15" font-weight="800">${i + 1}</text>`,
      circle(88, 53 + i * 34, 9, i ? "quiet" : "hot"),
      `<rect class="line ${i ? "" : "hot"}" x="108" y="${45 + i * 34}" width="${156 - i * 32}" height="16" rx="3"/>`,
    ),
  ),
  drag:
    path(
      repeat(8, (i) => `M${48 + i * 32} 28v144`) +
        repeat(5, (i) => `M48 ${36 + i * 32}h224`),
      "open quiet",
    ) +
    rect(80, 68, 64, 64, 3, "open quiet") +
    group(
      move(64, 0),
      rect(80, 68, 64, 64, 3, "hot"),
      repeat(4, (i) =>
        rect(77 + (i % 2) * 64, 65 + Math.floor(i / 2) * 64, 6, 6, 1, "hot"),
      ),
      path("m134 122 6 20 5-8 9-2Z", "hot"),
    ),
  dashboard:
    rect(38, 28, 116, 66, 4) +
    rect(166, 28, 116, 66, 4) +
    rect(38, 106, 244, 66, 4) +
    trace("M50 76l20-18 16 10 22-26 32 14", "open hot") +
    path("M224 42a20 20 0 1 1-18 28", "open") +
    path("M224 42a20 20 0 0 0-18 28", "open hot") +
    repeat(
      14,
      (i) =>
        `<rect class="dim-fill" x="${52 + i * 16}" y="${162 - [18, 30, 24, 38, 44, 28, 34, 48, 40, 26, 36, 30, 44, 22][i]}" width="8" height="${[18, 30, 24, 38, 44, 28, 34, 48, 40, 26, 36, 30, 44, 22][i]}" rx="1"/>`,
    ),
  parking:
    repeat(5, (i) =>
      path(`M${54 + i * 53} 40v52M${54 + i * 53} 116v52`, "open quiet"),
    ) +
    rect(64, 48, 32, 38, 7) +
    rect(170, 122, 32, 38, 7) +
    rect(223, 48, 32, 38, 7) +
    group(move(0, -8), rect(117, 124, 32, 38, 7, "hot")) +
    trace("M133 116c0-20 0-32 0-44", "open hot"),
  dbs:
    [40, 72, 104, 136]
      .map(
        (y) =>
          path(`M52 ${y}v26c0 8 90 8 90 0v-26`, "") +
          path(`M52 ${y}c0-9 90-9 90 0s-90 9-90 0Z`, ""),
      )
      .reverse()
      .join("") +
    trace("M150 106h48", "open hot") +
    group(
      move(10, 0),
      [92, 112]
        .map(
          (y) =>
            path(`M210 ${y}v16c0 6 52 6 52 0v-16`, "hot") +
            path(`M210 ${y}c0-6 52-6 52 0s-52 6-52 0Z`, "hot"),
        )
        .reverse()
        .join(""),
    ) +
    path("M190 100l8 6-8 6", "open hot"),
  cdn:
    page(123, 44, 74, 96, "hot") +
    [
      [52, 52],
      [268, 52],
      [44, 140],
      [276, 140],
    ]
      .map(
        ([x, y], i) =>
          circle(x, y, 13, i ? "quiet" : "") +
          bar(x - 6, y - 1.5, 12) +
          trace(
            "M" +
              (x + (x < 160 ? 13 : -13)) +
              " " +
              y +
              "C" +
              (x < 160 ? x + 40 : x - 40) +
              " " +
              y +
              " " +
              (x < 160 ? 104 : 216) +
              " 92 " +
              (x < 160 ? 119 : 201) +
              " 92",
            "open hot",
            i * 0.02,
          ),
      )
      .join("") +
    group(
      move(0, 4),
      rect(146, 148, 28, 22, 4, "hot"),
      path("M152 148v-6a8 8 0 0 1 16 0v6", "open hot"),
    ),
  scroll:
    rect(84, 22, 152, 156, 5) +
    '<clipPath id="v"><rect x="85" y="23" width="150" height="154"/></clipPath><g clip-path="url(#v)">' +
    group(move(0, -46), page(116, 36, 88, 108), page(116, 154, 88, 108)) +
    "</g>" +
    path("M246 30v140", "open quiet") +
    group(move(0, 40), rect(243, 40, 6, 46, 3, "hot")),
  tests:
    rect(46, 34, 134, 132, 5) +
    repeat(8, (i) =>
      bar(
        62 + (i % 3) * 8,
        52 + i * 14,
        [70, 54, 84, 40, 76, 60, 48, 66][i],
        i === 3 ? "hot-fill" : "dim-fill",
      ),
    ) +
    trace("M58 95.500h72", "open hot") +
    repeat(
      4,
      (i) =>
        circle(212, 54 + i * 31, 9, i === 1 ? "hot" : "quiet") +
        (i === 1
          ? path("m208 81 8 8m0-8-8 8", "open hot")
          : path("m208 " + (54 + i * 31) + " 3 3 6-6", "open")) +
        bar(230, 52 + i * 31, 40 - (i % 2) * 12),
    ),
  upload: repeat(
    4,
    (i) =>
      rect(48, 34 + i * 34, 224, 26, 4, i === 1 ? "hot" : "") +
      bar(62, 45 + i * 34, 46 + (i % 2) * 14) +
      '<rect class="dim-fill" x="136" y="' +
      (45 + i * 34) +
      '" width="96" height="4" rx="2"/><rect class="' +
      (i === 1 ? "hot-fill" : "dim-fill") +
      '" x="136" y="' +
      (45 + i * 34) +
      '" width="' +
      [96, 62, 30, 0][i] +
      '" height="4" rx="2"/>' +
      (i === 1
        ? path("M258 43a5 5 0 1 0 1.5 5M259 40v4h-4", "open hot")
        : circle(255, 47 + i * 34, 4, "quiet")),
  ),
  tree:
    path(
      "M66 62v104M66 86h20M66 110h20M66 162h20M98 122v24M98 138h18",
      "open quiet",
    ) +
    [
      [52, 40, 90],
      [88, 76, 104],
      [88, 100, 92],
      [118, 128, 80],
      [88, 152, 110],
    ]
      .map(([x, y, w], i) =>
        group(
          i === 2 ? move(34, 14) : "",
          rect(x, y, w, 19, 4, i === 2 ? "hot" : ""),
          path(
            "M" + (x + 8) + " " + (y + 6) + "h4l2 2h5v6h-11Z",
            i === 2 ? "open hot" : "open",
          ),
          bar(x + 26, y + 8, w - 38),
        ),
      )
      .join(""),
  mail:
    rect(84, 58, 152, 98, 6) +
    trace("m86 62 74 54 74-54") +
    path("m86 152 52-48M234 152l-52-48", "open quiet") +
    group(
      move(0, -8),
      circle(236, 58, 15, "hot"),
      path(
        "M230 62c2-2 2-4 2-6a4 4 0 0 1 8 0c0 2 0 4 2 6ZM234.5 65.500a2 2 0 0 0 3 0",
        "open hot",
      ),
    ),
  untangle:
    path(
      "M44 56c60 0 40 88 88 88M44 100c50 0 30-60 88-44M44 144c70 0 20-70 88-40",
      "open quiet",
    ) +
    rect(132, 38, 56, 124, 5, "hot") +
    bar(144, 58, 32) +
    bar(144, 70, 22) +
    rect(144, 118, 32, 26, 4, "quiet") +
    path("M144 126h32", "open quiet") +
    trace("M188 100h84", "open hot") +
    path("m264 93 8 7-8 7", "open hot"),
  loop:
    rect(112, 68, 96, 64, 6) +
    path("M112 86h96", "open") +
    bar(124, 112, 34) +
    trace("M226 62a80 62 0 1 0 14 50", "open hot") +
    path("m214 58 13 4-4 13", "open hot") +
    group(
      move(6, 6),
      circle(242, 124, 11, "hot"),
      path("m237 124 4 4 7-8", "open hot"),
    ),
  pipeline:
    path(
      "M62 100h196M62 100c30 0 20-48 56-48h60c36 0 26 48 56 48M62 100c30 0 20 48 56 48h60c36 0 26-48 56-48",
      "open quiet",
    ) +
    trace("M62 100h196", "open hot") +
    [
      [62, 100],
      [118, 52],
      [178, 52],
      [118, 148],
      [178, 148],
      [148, 100],
      [258, 100],
    ]
      .map(
        ([x, y], i) =>
          circle(x, y, 11, i === 0 || i > 4 ? "hot" : "") +
          path(
            "m" + (x - 4) + " " + y + " 3 3 5-6",
            i === 0 || i > 4 ? "open hot" : "open quiet",
          ),
      )
      .join(""),
  hmr:
    rect(52, 36, 216, 128, 6) +
    path("M52 56h216", "open quiet") +
    circle(64, 46, 3, "quiet") +
    circle(74, 46, 3, "quiet") +
    rect(68, 70, 84, 78, 4, "quiet") +
    rect(168, 70, 84, 78, 4, "hot") +
    trace("M196 100a15 15 0 0 1 27-5M225 118a15 15 0 0 1-27 5", "open hot") +
    path("M224 86v10h-10M197 132v-10h10", "open hot") +
    bar(80, 84, 56) +
    bar(80, 96, 40),
  invite:
    circle(160, 100, 58, "quiet open") +
    [
      [160, 60],
      [122, 118],
      [198, 118],
    ]
      .map(
        ([x, y]) =>
          circle(x, y - 6, 9) +
          path("M" + (x - 15) + " " + (y + 18) + "c0-20 30-20 30 0Z", ""),
      )
      .join("") +
    group(
      move(-22, 0),
      circle(258, 78, 9, "hot"),
      path("M243 102c0-20 30-20 30 0Z", "hot"),
      path("M258 112v14M251 119h14", "open hot"),
    ),
  browsers:
    rect(98, 32, 164, 96, 5, "quiet") +
    rect(78, 48, 164, 96, 5) +
    group(
      move(-10, 8),
      rect(58, 64, 164, 100, 5, "hot"),
      path("M58 82h164", "open hot"),
      circle(68, 73, 2.5, "hot"),
      circle(77, 73, 2.5, "hot"),
      path("M140 96v24M140 131v1", "open hot"),
      path("m140 88 28 52h-56Z", "open hot"),
    ),
  pulse:
    trace("M36 124h64l12-30 18 60 16-84 16 66 10-12h112", "open hot") +
    path("M116 52a62 62 0 0 1 88 0M130 66a42 42 0 0 1 60 0", "open quiet") +
    circle(160, 80, 3, "hot-fill") +
    path("M36 164h248", "open quiet") +
    repeat(
      12,
      (i) =>
        '<rect class="dim-fill" x="' +
        (42 + i * 20) +
        '" y="160" width="3" height="8" rx="1"/>',
    ),
  sync:
    rect(40, 40, 92, 120, 5) +
    rect(188, 40, 92, 120, 5) +
    repeat(
      4,
      (i) =>
        rect(
          52,
          56 + i * 24,
          68 - (i % 2) * 16,
          14,
          7,
          i === 1 ? "hot" : "quiet",
        ) +
        rect(
          200,
          56 + i * 24,
          68 - (i % 2) * 16,
          14,
          7,
          i === 1 ? "hot" : "quiet",
        ),
    ) +
    trace("M138 84h42", "open hot") +
    path("m174 78 6 6-6 6", "open hot") +
    path("M182 118h-42m6-6-6 6 6 6", "open"),
  columns:
    rect(40, 36, 240, 128, 4) +
    path(
      "M40 60h240M40 86h240M40 112h240M40 138h240M100 36v128M220 36v128",
      "open quiet",
    ) +
    repeat(5, (i) => bar(50, 47 + i * 26, 34) + bar(232, 47 + i * 26, 32)) +
    group(
      move(0, -10),
      rect(112, 32, 96, 136, 4, "hot"),
      repeat(5, (i) =>
        bar(124, 47 + i * 26, 56 - (i % 2) * 14, i ? "dim-fill" : "hot-fill"),
      ),
    ),
  steps:
    rect(70, 30, 180, 140, 6) +
    repeat(
      3,
      (i) =>
        circle(100 + i * 60, 52, 8, i === 1 ? "hot" : "quiet") +
        (i < 2 ? path("M" + (110 + i * 60) + " 52h40", "open quiet") : ""),
    ) +
    repeat(
      3,
      (i) =>
        bar(88, 85 + i * 26, 70 - i * 12) +
        rect(204, 78 + i * 26, 30, 16, 8, i === 1 ? "hot" : "quiet") +
        group(
          i === 1 ? move(-13, 0) : "",
          circle(
            i === 1 ? 225 : 213,
            86 + i * 26,
            5,
            i === 1 ? "hot-fill" : "quiet",
          ),
        ),
    ),
  rules:
    rect(76, 30, 130, 140, 5) +
    repeat(
      6,
      (i) =>
        path(
          "m90 " + (52 + i * 19) + " 3 3 5-6",
          i === 2 ? "open hot" : "open quiet",
        ) +
        bar(
          106,
          51 + i * 19,
          [78, 60, 84, 48, 72, 56][i],
          i === 2 ? "hot-fill" : "dim-fill",
        ),
    ) +
    group(move(-14, -12), path("m214 104 38 16-16 6-6 16Z", "hot")),
  quiz:
    rect(66, 28, 188, 144, 6) +
    bar(84, 48, 126) +
    bar(84, 59, 80) +
    repeat(
      3,
      (i) =>
        rect(84, 76 + i * 28, 152, 20, 4, i === 1 ? "hot" : "quiet") +
        circle(97, 86 + i * 28, 4.5, i === 1 ? "hot" : "quiet") +
        (i === 1 ? '<circle class="hot-fill" cx="97" cy="114" r="2.5"/>' : "") +
        bar(110, 84 + i * 28, [84, 104, 66][i]),
    ),
  video:
    rect(56, 32, 208, 116, 6) +
    circle(160, 90, 24, "hot") +
    path("m153 79 18 11-18 11Z", "hot") +
    path("M56 166h208", "open quiet") +
    trace("M56 166h92", "open hot") +
    group(move(26, 0), circle(148, 166, 6, "hot")),
  twins:
    group(
      move(12, 0),
      rect(44, 46, 84, 60, 5, "hot"),
      bar(56, 60, 46, "hot-fill"),
      bar(56, 74, 58),
      bar(56, 86, 38),
    ) +
    group(
      move(-12, 0),
      rect(192, 46, 84, 60, 5, "hot"),
      bar(204, 60, 46, "hot-fill"),
      bar(204, 74, 58),
      bar(204, 86, 38),
    ) +
    path("M86 106v20h148v-20M160 126v18", "open quiet") +
    circle(160, 156, 11) +
    path("M155 153h10M155 159h10", "open"),
  table:
    rect(40, 30, 240, 140, 4) +
    path(
      "M40 54h240M40 77h240M40 100h240M40 123h240M40 146h240",
      "open quiet",
    ) +
    repeat(
      6,
      (i) =>
        rect(50, 38 + i * 23, 8, 8, 2, i === 3 ? "hot" : "quiet") +
        bar(70, 41 + i * 23, 60 - (i % 3) * 10) +
        bar(156, 41 + i * 23, 40) +
        bar(222, 41 + i * 23, 34 - (i % 2) * 8),
    ) +
    rect(40, 100, 240, 23, 0, "open hot"),
  frame:
    rect(40, 30, 240, 140, 4) +
    path("M40 54h240M120 30v140M200 30v140", "open quiet") +
    repeat(
      5,
      (i) =>
        bar(52, 40 + i * 26, 46) +
        bar(132, 40 + i * 26, 40) +
        bar(212, 40 + i * 26, 48),
    ) +
    group(
      move(18, 0),
      path("M200 30v140", "open hot"),
      rect(195, 90, 10, 20, 3, "hot"),
    ),
  prompt:
    rect(48, 36, 224, 128, 6) +
    path("M48 56h224", "open quiet") +
    circle(60, 46, 3, "quiet") +
    circle(70, 46, 3, "quiet") +
    path("m66 76 8 7-8 7", "open hot") +
    bar(84, 81.5, 96, "hot-fill") +
    repeat(3, (i) => bar(66, 104 + i * 15, [150, 118, 74][i])) +
    '<rect class="hot-fill" x="146" y="131" width="6" height="11"/>',
  caret:
    rect(48, 36, 224, 128, 6) +
    repeat(6, (i) =>
      bar(
        66 + [0, 12, 24, 24, 12, 0][i],
        56 + i * 17,
        [64, 90, 70, 104, 48, 30][i],
      ),
    ) +
    rect(86, 102, 134, 15, 3, "open hot") +
    group(move(-12, -10), path("m206 112 34 14-14 6-6 14Z", "hot")),
  site:
    rect(48, 32, 224, 136, 6) +
    path("M48 52h224", "open quiet") +
    circle(60, 42, 3, "quiet") +
    circle(70, 42, 3, "quiet") +
    '<rect class="hot-fill" x="70" y="78" width="96" height="16" rx="3"/>' +
    bar(70, 106, 130) +
    bar(70, 118, 104) +
    group(move(0, -6), circle(228, 100, 22, "hot")) +
    bar(70, 144, 40),
  blocks:
    rect(48, 32, 224, 136, 6) +
    path("M48 52h224M104 52v116", "open quiet") +
    repeat(4, (i) => bar(60, 68 + i * 14, 30)) +
    group(move(0, -5), rect(118, 66, 64, 40, 4, "hot")) +
    rect(192, 66, 66, 40, 4) +
    rect(118, 116, 140, 40, 4, "quiet") +
    bar(130, 78, 34, "hot-fill") +
    bar(204, 78, 34) +
    bar(130, 130, 90),
};

export const drawingMarkup = (name: string) =>
  `<svg viewBox="0 0 320 200" aria-hidden="true">${DRAWINGS[name as keyof typeof DRAWINGS]}</svg>`;
