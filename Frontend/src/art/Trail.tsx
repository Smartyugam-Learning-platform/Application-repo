import { useEffect, useRef } from "react";
/** Trace the trail through actual button centres so it also follows the portrait layout. */
export function Trail() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current,
      parent = canvas?.parentElement;
    if (!canvas || !parent) return;
    function draw() {
      if (!canvas || !parent) return;
      const bounds = parent.getBoundingClientRect(),
        scale = Math.min(devicePixelRatio, 2),
        g = canvas.getContext("2d");
      if (!g) return;
      canvas.width = bounds.width * scale;
      canvas.height = bounds.height * scale;
      g.scale(scale, scale);
      const points = [...parent.querySelectorAll(".map-node span")].map((e) => {
        const r = e.getBoundingClientRect();
        return [
          r.left - bounds.left + r.width / 2,
          r.top - bounds.top + r.height / 2,
        ];
      });
      if (!points.length) return;
      g.beginPath();
      g.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i++) {
        const [x, y] = points[i],
          [px, py] = points[i - 1],
          middle = (py + y) / 2;
        g.bezierCurveTo(px, middle, x, middle, x, y);
      }
      g.strokeStyle = "#baa16c";
      g.lineWidth = 12;
      g.lineCap = "round";
      g.stroke();
      g.strokeStyle = "#f7df9d";
      g.lineWidth = 8;
      g.stroke();
      g.strokeStyle = "#a7874d";
      g.lineWidth = 1.5;
      g.setLineDash([3, 8]);
      g.stroke();
    }
    const o = new ResizeObserver(draw);
    o.observe(parent);
    draw();
    document.fonts.ready.then(draw);
    return () => o.disconnect();
  }, []);
  return <canvas className="trail" ref={ref} aria-hidden="true" />;
}
