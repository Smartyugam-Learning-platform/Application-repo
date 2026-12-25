import {
  type Pen,
  oval,
  path,
  line,
  at,
  rng,
  pine,
  tree,
  cloud,
} from "./brush";
export function cardScene(g: Pen) {
  const r = rng(99);
  g.fillStyle = "#ffd267";
  g.fillRect(0, 0, 400, 200);
  oval(g, 306, 67, 26, 26, "#fff7a1");
  path(
    g,
    "M0 145 Q60 113 132 138 T275 123 Q341 89 400 112 V200 H0Z",
    "#92cb70",
  );
  path(g, "M0 169 Q109 129 206 160 Q287 138 400 151 V200 H0Z", "#69b879");
  for (const [x, y, s] of [
    [24, 152, 0.77],
    [53, 152, 0.54],
    [324, 142, 0.6],
    [355, 145, 0.9],
    [377, 153, 0.71],
  ])
    pine(g, x, y, s);
  for (let i = 0; i < 20; i++)
    oval(g, r() * 400, 169 + r() * 30, 2, 1.3, "#ebd992");
}
export function seedScene(g: Pen, stage: number, t: number, play: boolean) {
  const r = rng(stage + 8),
    rain = stage === 1;
  const sky = g.createLinearGradient(0, 0, 0, 180);
  sky.addColorStop(0, rain ? "#9dbdd7" : stage === 2 ? "#ffdfa1" : "#9dddeb");
  sky.addColorStop(1, rain ? "#d5e6e2" : "#fdf1cc");
  g.fillStyle = sky;
  g.fillRect(0, 0, 720, 340);
  oval(g, 555, 68, 33, 33, rain ? "#d2d9c5" : "#f4c666");
  if (stage === 2)
    for (let i = 0; i < 12; i++)
      at(
        g,
        555,
        68,
        1,
        () =>
          line(
            g,
            [
              [0, -40],
              [0, -50 - Math.sin(t) * 4],
            ],
            "#ecc16b",
            3,
          ),
        (i * Math.PI) / 6,
      );
  cloud(g, (rain ? 326 : 135) + Math.sin(t * 0.32) * 18, 65, 0.93);
  cloud(g, 591 + Math.sin(t * 0.21) * 24, 49, 0.62);
  path(g, "M0 160 Q120 70 243 130 T492 128 Q582 70 720 98 V211 H0Z", "#b4cca4");
  path(
    g,
    "M0 148 Q108 139 224 174 Q366 115 480 153 T720 144 V211 H0Z",
    "#91b893",
  );
  for (const [x, y, s] of [
    [34, 157, 0.74],
    [90, 161, 0.53],
    [640, 155, 0.6],
    [674, 150, 0.89],
  ])
    tree(g, x, y, s);
  path(
    g,
    "M0 182 Q140 161 284 178 T550 173 Q640 166 720 172 V340 H0Z",
    "#9c704e",
  );
  path(
    g,
    "M0 181 Q140 160 284 177 T550 172 Q640 165 720 171",
    "",
    "#81a868",
    9,
  );
  for (let i = 0; i < 140; i++)
    oval(
      g,
      r() * 720,
      195 + r() * 145,
      1 + r() * 4,
      1 + r() * 2,
      i % 2 ? "#b78b66" : "#8a6148",
    );
  const flowers = rng(87);
  for (let j = 0; j < 28; j++) {
    const x = 10 + 695 * flowers();
    if (Math.abs(x - 360) < 75) continue;
    const y = 166 + flowers() * 6;
    at(
      g,
      x,
      y,
      0.5 + flowers() * 0.65,
      () => {
        line(
          g,
          [
            [0, 0],
            [0, -15],
          ],
          "#59865a",
          2,
        );
        oval(g, -4, -6, 6, 2, "#679752", 0.55);
        oval(g, 4, -9, 5, 2, "#58894b", -0.51);
        if (j % 3 === 0) return;
        for (let petal = 0; petal < 5; petal++) {
          at(
            g,
            0,
            -15,
            1,
            () => oval(g, 0, -3, 2.1, 3.4, j % 2 ? "#fff8d0" : "#eb9876"),
            petal * Math.PI * 0.4,
          );
        }
        oval(g, 0, -15, 2.4, 2.4, "#efb54c");
      },
      Math.sin(t * 1.4 + x) * 0.09,
    );
  }
  const growth = play ? Math.min(1, 0.12 + t * 0.64) : 1;
  if (stage >= 3) {
    g.save();
    g.beginPath();
    g.rect(282, 235, 155, stage === 3 ? 95 * growth : 95);
    g.clip();
    for (let i = 0; i < 7; i++) {
      const x = 310 + i * 14;
      path(
        g,
        "M360 238 Q" +
          (337 + i * 6) +
          " 254 " +
          x +
          " " +
          (272 + (i % 3) * 15) +
          " l" +
          (i % 2 ? 8 : -8) +
          " 16",
        "",
        "#e4c493",
        2.5,
      );
    }
    g.restore();
  }
  at(g, 360, 222, 1, () => {
    path(
      g,
      "M-18 15 Q-34 -6 -11 -22 Q5 -28 10 -41 Q35 -22 27 3 Q20 27 -4 26Z",
      "#d5a65e",
      "#936c3d",
      2,
    );
    oval(g, -7, 3, 2.7, 4, "#58482f");
    oval(g, 12, 1, 2.7, 4, "#58482f");
    path(g, "M-2 10 q6 6 11 -1", "", "#674d30", 2);
  });
  if (stage >= 4) {
    const h = stage === 5 ? 118 : 66;
    g.save();
    if (stage === 4) {
      g.translate(360, 196);
      g.scale(0.4 + 0.6 * growth, growth);
      g.translate(-360, -196);
    }
    path(g, "M360 206 Q345 169 359 " + (188 - h), "", "#528250", 6);
    oval(g, 343, 153, 20, 8, "#669b5e", 0.54);
    oval(g, 374, 136, 21, 8, "#78aa62", -0.58);
    g.restore();
    if (stage === 5) {
      for (let i = 0; i < 10; i++)
        at(
          g,
          359,
          70,
          growth,
          () => oval(g, 0, -16, 7, 14, "#edb64e"),
          (i * Math.PI) / 5 + t * 0.016,
        );
      oval(g, 359, 70, 11, 11, "#ac793b");
      at(g, 424 + Math.sin(t) * 8, 93 + Math.cos(t * 2) * 6, 1, () => {
        oval(g, -5, -2, 6, 9, "#dd9664", -0.5);
        oval(g, 5, -2, 6, 9, "#db875d", 0.5);
        line(
          g,
          [
            [0, -5],
            [0, 6],
          ],
          "#69503b",
          2,
        );
      });
    }
  }
  if (rain)
    for (let i = 0; i < 35; i++) {
      const x = 110 + r() * 440,
        y = (r() * 200 + t * 65) % 190;
      line(
        g,
        [
          [x, y],
          [x - 3, y + 8],
        ],
        "#89b3c2",
        1.8,
      );
    }
}
