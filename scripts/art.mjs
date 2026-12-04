import sharp from "sharp";
import { mkdir } from "node:fs/promises";
await Promise.all(
  ["assets", "public/art"].map((p) => mkdir(p, { recursive: true })),
);
const rect = (x, y, w, h, c) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
const poly = (p, c) => `<polygon points="${p}" fill="${c}"/>`;
const raster = (body, w, h, path, scale = 1) =>
  sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" shape-rendering="crispEdges">${body}</svg>`,
    ),
  )
    .resize(w * scale, h * scale, { kernel: "nearest" })
    .png()
    .toFile(path);
let seed = 98;
const rand = (n) => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) % n;
const cube = (x, y, w, h, colors) =>
  poly(
    `${x},${y} ${x + w},${y - w / 2} ${x + 2 * w},${y} ${x + w},${y + w / 2}`,
    colors[0],
  ) +
  poly(
    `${x},${y} ${x + w},${y + w / 2} ${x + w},${y + w / 2 + h} ${x},${y + h}`,
    colors[1],
  ) +
  poly(
    `${x + w},${y + w / 2} ${x + 2 * w},${y} ${x + 2 * w},${y + h} ${x + w},${y + w / 2 + h}`,
    colors[2],
  );
let hero = "";
for (let i = 0; i < 70; i++) {
  const x = rand(240),
    y = rand(145),
    c = ["#69578c", "#b9a4ed", "#f4d389"][i % 3];
  hero += rect(x, y, 1, 1, c);
  if (i % 9 === 0) hero += rect(x - 2, y, 5, 1, c) + rect(x, y - 2, 1, 5, c);
}
const tiles = [];
for (let a = -4; a <= 4; a++)
  for (let b = -4; b <= 4; b++) {
    if (
      Math.abs(a) + Math.abs(b) > 6 ||
      (Math.abs(a) + Math.abs(b) === 6 && rand(3) === 0)
    )
      continue;
    tiles.push([a, b]);
  }
for (const [a, b] of tiles.sort((p, q) => p[0] + p[1] - q[0] - q[1])) {
  const x = 115 + (a - b) * 7,
    y = 98 + (a + b) * 3.5,
    h = 4 + rand(15);
  hero += cube(x, y, 7, h, [
    ["#9784e9", "#ad91ed", "#ae9cf6", "#937de0"][rand(4)],
    "#6751a7",
    "#493579",
  ]);
  if (rand(4) === 0) hero += rect(x + 3, y, 3, 1, "#cab7ff");
}
hero += cube(86, 45, 32, 36, ["#fff28a", "#ffce47", "#f69c33"]);
hero += cube(88, 45, 30, 33, ["#ffe474", "#ffd558", "#ffae37"]);
const glyph = [
  "011110",
  "110011",
  "000011",
  "000110",
  "001100",
  "001100",
  "000000",
  "001100",
];
for (let y = 0; y < 8; y++)
  for (let x = 0; x < 6; x++)
    if (glyph[y][x] === "1") {
      hero += rect(93 + x * 3, 51 + y * 3 + x * 1.45, 3, 3.8, "#925c30");
      hero += rect(125 + x * 3, 57 + y * 3 - x * 1.45, 3, 3.8, "#b87823");
    }
hero +=
  cube(64, 67, 5, 5, ["#b99bff", "#8f68dd", "#624598"]) +
  cube(162, 35, 6, 6, ["#b7ffe9", "#5cd4ba", "#3f9f98"]) +
  cube(152, 97, 4, 4, ["#ffe99d", "#efc866", "#aa8847"]);
await raster(hero, 238, 142, "public/art/island.png", 3);
const sprites = {
  blur: [
    "..pppp..",
    "..pbbp..",
    "..pbbp..",
    "...pp...",
    "...ww...",
    "..wwwww.",
    ".wwwwwww",
    ".wwwwwww",
  ],
  threshold: [
    "y......y",
    "yy....yy",
    "kyyyyyyk",
    ".yyyyyy.",
    ".yk yy k.".replaceAll(" ", ""),
    ".yryyry.",
    "..yyyy..",
    "..y..y..",
  ],
  pixel: [
    "...ww...",
    "..wkkww.",
    ".wwkkwww",
    ".kwwwwwk",
    ".kwwkkwk",
    "..wwkkw.",
    "...www..",
  ],
  noise: [
    "....yy....",
    "....yy....",
    "...yyyy...",
    "yyyyyyyyyy",
    ".yyyyyyyy.",
    "..yyyyyy..",
    "..yyy yyy.".replace(" ", ""),
    "..yy..yy..",
    ".y......y.",
  ],
};
const colors = {
  p: "#502c67",
  b: "#dda37f",
  w: "#f4e8fe",
  y: "#ffe071",
  k: "#302741",
  r: "#f67875",
};
for (const [kind, rows] of Object.entries(sprites)) {
  let icon = "";
  rows.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (colors[c]) icon += rect(x + 2, y + 2, 1, 1, colors[c]);
    }),
  );
  await raster(icon, 14, 13, "public/art/" + kind + ".png", 8);
}
for (const [cat, kind] of ["blur", "threshold", "pixel", "noise"].entries())
  for (let i = 0; i < (cat === 2 ? 7 : 6); i++) {
    const skin = [
        "#de9976",
        "#98624f",
        "#f4b895",
        "#be8167",
        "#de9a73",
        "#bb805e",
        "#975942",
      ][i],
      hair = [
        "#624154",
        "#281e30",
        "#a36e47",
        "#eac271",
        "#382839",
        "#734427",
        "#292632",
      ][i],
      shirt = [
        "#ac7acf",
        "#4fa4a5",
        "#ed9656",
        "#7066bd",
        "#c76b88",
        "#8176bd",
        "#c56674",
      ][i];
    let art = "";
    if (cat === 1) {
      const ground = [
        "#edc441",
        "#7bbfa0",
        "#f0a064",
        "#80bad7",
        "#df9fbe",
        "#b88a62",
      ][i];
      art +=
        poly(
          `8,24 ${7 + i},${3 + i} 17,17 28,16 ${39 - i},${2 + i} 37,26 40,38 33,49 14,49 6,39`,
          ground,
        ) +
        rect(13, 28, 4, 5, "#393242") +
        rect(29, 28, 4, 5, "#393242") +
        rect(18, 39, 9, 2, "#68504b") +
        rect(9, 35, 5, 3, "#d58477") +
        rect(32, 35, 5, 3, "#d58477");
    } else {
      art +=
        rect(
          0,
          0,
          48,
          54,
          [
            "#dcc5e0",
            "#a7d8da",
            "#e1c6ae",
            "#b6c5dc",
            "#ceb9d5",
            "#a9cfc6",
            "#cbc1d4",
          ][i],
        ) +
        rect(5, 44, 38, 10, shirt) +
        rect(12, 38, 24, 16, shirt) +
        rect(19, 34, 10, 8, skin) +
        rect(11, 14, 26, 16, skin) +
        rect(14, 11, 20, 24, skin) +
        rect(18, 32, 12, 6, skin) +
        rect(10, 9 + (i % 3), 28, 9, hair) +
        rect(14, 6, 20, 7, hair) +
        rect(10, 15, 4, 8 + i, hair) +
        rect(33, 14, 5, 7 + (cat === 0 ? 11 : 0), hair) +
        rect(16, 22, 4, 2, "#3a303d") +
        rect(28, 22, 4, 2, "#3a303d") +
        rect(21, 30, 7, 2, "#975d5b");
      if (cat === 2)
        art += rect(20, 44, 7, 3, "#fff4d3") + rect(23, 44, 3, 8, "#fff4d3");
    }
    await raster(art, 48, 54, `assets/${kind}-${i}.png`, 4);
  }
