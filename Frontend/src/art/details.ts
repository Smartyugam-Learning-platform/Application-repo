import { type Pen, at, oval, poly, line, path, box, rng } from "./brush";
export function meadow(g: Pen) {
  const r = rng(1205);
  for (const [cx, cy, rad] of [
    [178, 246, 48],
    [266, 307, 38],
    [425, 198, 23],
    [502, 267, 40],
    [389, 332, 24],
    [183, 324, 19],
  ])
    for (let i = 0; i < 26; i++) {
      const x = cx + (r() - 0.5) * rad * 1.9,
        y = cy + (r() - 0.5) * rad * 0.53,
        s = 0.3 + r() * 0.7;
      at(g, x, y, s, () => {
        path(g, "M-3 0 q-1 -4 -4 -6 q5 1 7 6 Q0 -7 3 -8 Q2 -3 2 0Z", "#85a866");
        if (i % 4 === 0) {
          oval(g, 2, -7, 2, 1.7, i % 3 ? "#f4d885" : "#e5aa81");
          oval(g, 1, -8, 0.7, 0.7, "#f7f2c6");
        }
      });
    }
  for (const [x, y, s] of [
    [158, 263, 0.8],
    [378, 218, 0.75],
    [315, 278, 0.4],
    [413, 289, 0.5],
    [455, 315, 0.8],
    [117, 213, 0.55],
    [223, 237, 0.58],
  ])
    at(g, x, y, s, () => {
      oval(g, 0, 0, 11, 2.7, "#6e8f6255");
      poly(
        g,
        [
          [-9, -1],
          [-7, -6],
          [-1, -9],
          [5, -8],
          [10, -2],
          [5, 1],
        ],
        "#a4a68b",
      );
      poly(
        g,
        [
          [-9, -1],
          [-7, -6],
          [-1, -9],
          [2, -8],
          [-1, -3],
        ],
        "#c4c5a5",
      );
      poly(
        g,
        [
          [1, -3],
          [5, -8],
          [10, -2],
          [5, 1],
        ],
        "#889581",
      );
    });
  // Terraced kitchen garden, planted in neat, individually drawn rows.
  at(g, 435, 235, 0.72, () => {
    poly(
      g,
      [
        [-30, 1],
        [10, -17],
        [39, -4],
        [-1, 14],
      ],
      "#b39a6a",
    );
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 5; j++) {
        const x = -22 + i * 7 + j * 6,
          y = 1 + i * 3 - j * 2.8;
        oval(g, x, y, 3, 1.3, "#887754");
        oval(g, x - 1, y - 2, 1.6, 3.4, "#5d925a", -0.5);
        oval(g, x + 1, y - 2, 1.2, 2.6, "#87ab66", 0.7);
      }
  });
  // A sandy beach with a boardwalk, rope posts and small stepping stones.
  at(g, 393, 355, 0.79, () => {
    for (let i = 0; i < 10; i++)
      poly(
        g,
        [
          [i * 3, i * 1.4],
          [i * 3 + 3, i * 1.4 + 1],
          [i * 3 + 11, i * 1.4 - 3],
          [i * 3 + 8, i * 1.4 - 4],
        ],
        i % 2 ? "#a78152" : "#b79260",
      );
    for (let i = 0; i < 3; i++) box(g, i * 12, i * 5 - 6, 2, 9, "#7f6b48");
    path(g, "M0 -5 Q6 0 12 0 Q19 7 24 5", "", "#87734c", 1);
  });
  for (let i = 0; i < 12; i++) {
    const x = 134 + i * 6,
      y = 211 + Math.sin(i * 0.5) * 1.8;
    line(
      g,
      [
        [x, y],
        [x, y - 5],
      ],
      "#a58e61",
      1.6,
    );
    if (i)
      line(
        g,
        [
          [x - 6, y - 2],
          [x, y - 2],
        ],
        "#b59d6c",
        1.7,
      );
  }
  for (const [x, y] of [
    [299, 250],
    [308, 246],
    [319, 244],
    [325, 240],
  ])
    oval(g, x, y, 3.6, 1.8, "#cfca9e", -0.22);
}
export function waterDetails(g: Pen) {
  const r = rng(2024);
  for (let i = 0; i < 50; i++) {
    const angle = r() * Math.PI * 2,
      x = 342 + Math.cos(angle) * (260 + r() * 33),
      y = 247 + Math.sin(angle) * (118 + r() * 33);
    if (y < 219 || x < 30 || x > 640) continue;
    const s = 3 + r() * 9;
    path(
      g,
      "M" + x + " " + y + " q" + s / 2 + " 1.8 " + s + " 0",
      "",
      "#acdbce",
      1.2,
    );
  }
}
