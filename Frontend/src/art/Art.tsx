import { useRef, useEffect } from "react";
import { island } from "./island";
import { cardScene, seedScene } from "./scenes";
import { Momo, type Mood } from "./Momo";
import { useSession } from "../store/local";
type Props = {
  kind: string;
  label: string;
  stage?: number;
  mood?: Mood;
  animated?: boolean;
  className?: string;
};
export function Art(props: Props) {
  if (props.kind === "momo")
    return (
      <Momo mood={props.mood} label={props.label} className={props.className} />
    );
  if (props.kind === "explorers")
    return (
      <div className="art momo-card-scene" role="img" aria-label={props.label}>
        <CanvasArt {...props} label="Garden meadow" />
        <Momo label="Momo waving" mood="greeting" />
      </div>
    );
  return <CanvasArt {...props} />;
}
function CanvasArt({
  kind,
  label,
  stage = 0,
  animated = false,
  className = "",
}: Props) {
  const ref = useRef<HTMLCanvasElement>(null),
    { values } = useSession();
  const [w, h] =
    kind === "island" ? [660, 418] : kind === "story" ? [720, 340] : [400, 200];
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const g = el.getContext("2d");
    if (!g) return;
    let frame = 0,
      visible = true,
      last = -100,
      elapsed = 0,
      prev = 0;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    function draw(t: number) {
      if (!el || !g) return;
      const d = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, el.clientWidth);
      const px = Math.round(width * d),
        py = Math.round(((width * h) / w) * d);
      if (el.width !== px || el.height !== py) {
        el.width = px;
        el.height = py;
      }
      g.setTransform(px / w, 0, 0, py / h, 0, 0);
      g.clearRect(0, 0, w, h);
      if (kind === "island") island(g);
      else if (kind === "story") {
        const play = animated && !media.matches && !values.reducedMotion;
        seedScene(g, stage, play ? t : 0, play);
      } else cardScene(g);
    }
    function tick(ts: number) {
      if (ts - last >= 40) {
        elapsed += prev ? Math.min(ts - prev, 100) : 0;
        prev = ts;
        last = ts;
        draw(elapsed / 1000);
      }
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      prev = 0;
      draw(elapsed / 1000);
      if (
        animated &&
        visible &&
        !document.hidden &&
        !values.reducedMotion &&
        !media.matches
      )
        frame = requestAnimationFrame(tick);
    }
    const obs = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      sync();
    });
    obs.observe(el);
    const resize = new ResizeObserver(() => draw(elapsed / 1000));
    resize.observe(el);
    media.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      cancelAnimationFrame(frame);
      obs.disconnect();
      resize.disconnect();
      media.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [kind, stage, animated, w, h, values.reducedMotion]);
  return (
    <canvas
      ref={ref}
      width={w}
      height={h}
      role="img"
      aria-label={label}
      className={"art " + className}
      style={{ aspectRatio: w + "/" + h }}
    />
  );
}
