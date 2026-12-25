import { useEffect, useRef } from "react";
import "../styles/garden.css";
export function GardenBackdrop() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let visible = true;
    const sync = () => {
      el.dataset.paused = String(!visible || document.hidden);
    };
    const o = new IntersectionObserver(([v]) => {
      visible = v.isIntersecting;
      sync();
    });
    o.observe(el);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      o.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  return (
    <div ref={ref} className="garden-backdrop" aria-hidden="true">
      <i className="garden-sun" />
      <i className="garden-cloud cloud-first" />
      <i className="garden-cloud cloud-second" />
      <i className="garden-hill hill-back" />
      <i className="garden-hill hill-front" />
      <i className="garden-fern fern-left" />
      <i className="garden-fern fern-right" />
      <span className="garden-butterfly butterfly-first">
        <i />
        <b />
      </span>
      <span className="garden-butterfly butterfly-second">
        <i />
        <b />
      </span>
      <i className="garden-flower flower-first" />
      <i className="garden-flower flower-second" />
    </div>
  );
}
