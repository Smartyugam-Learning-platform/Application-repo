export type Pen = CanvasRenderingContext2D;
export function oval(
  g: Pen,
  x: number,
  y: number,
  rx: number,
  ry: number,
  c: string,
  angle = 0,
) {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  g.fill();
}
export function path(g: Pen, d: string, c: string, stroke?: string, width = 1) {
  const p = new Path2D(d);
  if (c) {
    g.fillStyle = c;
    g.fill(p);
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = width;
    g.lineJoin = "round";
    g.lineCap = "round";
    g.stroke(p);
  }
}
export function line(g: Pen, points: number[][], c: string, width = 2) {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.strokeStyle = c;
  g.lineWidth = width;
  g.lineCap = "round";
  g.stroke();
}
export function poly(g: Pen, points: number[][], c: string) {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = c;
  g.fill();
}
export function at(
  g: Pen,
  x: number,
  y: number,
  s: number,
  draw: () => void,
  angle = 0,
) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.rotate(angle);
  draw();
  g.restore();
}
export function rng(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function box(
  g: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  c: string,
  r = 0,
) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fillStyle = c;
  g.fill();
}
export function star(g: Pen, x: number, y: number, r: number, color: string) {
  const pts = Array.from({ length: 10 }, (_, i) => [
    x + Math.cos((i * Math.PI) / 5 - Math.PI / 2) * r * (i % 2 ? 0.46 : 1),
    y + Math.sin((i * Math.PI) / 5 - Math.PI / 2) * r * (i % 2 ? 0.46 : 1),
  ]);
  poly(g, pts, color);
}
export function pine(g: Pen, x: number, y: number, s: number, tone = 0) {
  at(g, x, y, s, () => {
    oval(g, 3, 1, 15, 4, "#285c4c33");
    box(g, -2, -28, 5, 29, "#79583b");
    const dark = ["#246657", "#42785a", "#285b4a"][tone % 3],
      lit = ["#47865e", "#6a9865", "#40806a"][tone % 3];
    for (let k = 0; k < 3; k++) {
      const w = 19 - k * 4,
        y = -k * 13;
      poly(
        g,
        [
          [-w, y - 4],
          [0, y - 30],
          [w, y - 4],
          [5, y],
          [-8, y - 1],
        ],
        dark,
      );
      poly(
        g,
        [
          [-w, y - 4],
          [0, y - 30],
          [-3, y - 8],
          [-10, y - 4],
        ],
        lit,
      );
    }
  });
}
export function tree(g: Pen, x: number, y: number, s: number) {
  at(g, x, y, s, () => {
    oval(g, 0, 1, 19, 5, "#55764437");
    path(
      g,
      "M-3 1 L-3 -28 L-12 -37 L-11 -41 L-1 -33 L3 -50 L5 -49 L4 -30 L12 -36 L14 -34 L4 -25 L4 1Z",
      "#846042",
    );
    oval(g, -12, -37, 13, 14, "#509166");
    oval(g, 9, -39, 17, 15, "#45845a");
    oval(g, -2, -49, 16, 16, "#70a566");
    oval(g, -10, -52, 9, 8, "#85b673");
  });
}
export function cloud(g: Pen, x: number, y: number, s: number) {
  at(g, x, y, s, () => {
    path(
      g,
      "M-38 5 Q-44 -4 -32 -8 Q-29 -20 -16 -15 Q-7 -36 9 -23 Q17 -21 19 -13 Q34 -16 37 -4 Q50 -3 46 5Z",
      "#fefdf6",
      "#d9e2ce",
      1.4,
    );
    path(g, "M-34 3 Q-5 5 31 1", "", "#e2e8da", 2);
  });
}
