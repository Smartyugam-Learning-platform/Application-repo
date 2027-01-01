import { useEffect, useId, useState } from "react";

// Traced from the Smartyugam logo file.
const WINE = "M223.8 56C180.2 58.2 161.7 65 139.9 86.9C96.8 130.3 100.9 208.3 148.2 246.6C152.2 249.9 167.2 261 181.5 271.4C219.8 299.2 227.7 305.5 229 309.5C230.3 313.5 229.5 318.6 227 321.9C224.6 325.1 179 356 154.6 371C131.2 385.4 130.4 385.6 119.9 380.8C94 369.2 69.4 385.3 69.5 414C69.5 457.2 128.1 463 141 421C143.9 411.7 144.7 410.7 156.7 403.6C162.6 400.1 178.3 390.5 191.5 382.3C251.7 344.6 264.6 337.8 280.1 335.6C296.1 333.2 301.9 328.4 300.6 318.7C299.3 309.1 282.7 294.4 241.6 266.5C175.2 221.4 163.9 211.9 154 193C137.7 161.6 149.2 121.5 178.9 106.1C194.7 97.8 197.2 97.5 249.5 97.5L295.5 97.5L301.1 94.8C317.7 87 317.4 65.5 300.6 58.4C293.5 55.5 257.5 54.4 223.8 56Z";
const AMBER = "M385.8 51.3C367 56.8 358.9 69.1 359 92.4L359 104.5L322.2 140.8C278.4 184.2 280.9 182.1 272.1 182.7C259.6 183.6 236 169 235.9 160.3C235.7 136.7 196.9 133 190.1 155.9C184.9 173 196.3 186.9 215.6 186.9C220.1 186.9 224.1 187.4 224.5 188C225 188.9 245.9 203.9 262.5 215.3C341 269.4 365.1 308.8 349 357C342.4 376.6 330 391 312.5 399.4C299 405.9 294.8 406.4 263 406.1C230.8 405.8 225.9 406.4 220 411.9C211.1 420.1 211.6 434.6 221.1 442.2C225.9 446.1 233.5 447.1 258 447.2C321.9 447.5 360.6 425 380.3 375.7C399.3 328.4 382 272 336.6 233.2C304.9 206.1 305.7 200.2 345.9 161.5C352.8 154.9 364.2 143.8 371.2 136.8L384.1 124.2L395.8 123.7C412.1 123.1 421.6 118 427.2 106.8C441.8 77.9 415.6 42.7 385.8 51.3Z";

/** The Smartyugam mark. With `draw`, the two strokes draw themselves from node to end. */
export function Mark({ size = 30, draw: animate = false }: { size?: number; draw?: boolean }) {
  const id = useId();
  const [draw, setDraw] = useState(animate);
  useEffect(() => {
    const timer = setTimeout(() => setDraw(false), 1500);
    return () => clearTimeout(timer);
  }, []);
  const mask = (name: string) => (draw ? `url(#${id}${name})` : undefined);
  return (
    <svg className={draw ? "mark draw" : "mark"} width={size} height={size} viewBox="58 42 386 416" aria-hidden>
      {draw && (
        <>
          <mask id={`${id}w`} maskUnits="userSpaceOnUse" x="40" y="30" width="420" height="440">
            <path className="ink1" pathLength={1} d="M105 415L268 320Q255 300 150 226C96 180 118 76 225 76L320 76" />
          </mask>
          <mask id={`${id}a`} maskUnits="userSpaceOnUse" x="40" y="30" width="420" height="440">
            <path className="ink2" pathLength={1} d="M396 86L292 196C384 262 402 330 352 388C322 425 290 427 208 427" />
            <path className="ink3" pathLength={1} d="M292 205L205 158" />
          </mask>
        </>
      )}
      <g mask={mask("w")}><path fill="#8b0e3a" d={WINE} /></g>
      <g mask={mask("a")}><path fill="#eea92a" d={AMBER} /></g>
    </svg>
  );
}

export function Brand({ size = 30, draw = false }: { size?: number; draw?: boolean }) {
  return (
    <span className="brand" style={{ fontSize: size * 0.64 }}>
      <Mark size={size} draw={draw} />
      <span>Smartyugam<span className="ai">.Ai</span></span>
    </span>
  );
}
