import { useEffect, useRef } from "react";
import { journey } from "../journey";

const SUMMIT_FT = 12420;

/** Boiling point of water (°F) at an altitude, via the standard atmosphere and Antoine's equation. */
function boilingPoint(ft: number) {
  const mmHg = 760 * Math.pow(1 - 2.25577e-5 * ft * 0.3048, 5.25588);
  const c = 1730.63 / (8.07131 - Math.log10(mmHg)) - 233.426;
  return (c * 9) / 5 + 32;
}

export default function Altimeter() {
  const root = useRef<HTMLDivElement>(null);
  const alt = useRef<HTMLSpanElement>(null);
  const boil = useRef<HTMLSpanElement>(null);
  const path = useRef<SVGPathElement>(null);
  const dot = useRef<SVGCircleElement>(null);

  useEffect(() => {
    const length = path.current?.getTotalLength() ?? 0;
    let shown = -1;
    return journey.subscribe((p) => {
      const u = Math.min(Math.max(p - 1, 0), 1);
      const ft = Math.round((SUMMIT_FT * u) / 10) * 10;
      root.current?.toggleAttribute("data-show", p > 0.85 && p < 2.4);
      if (ft === shown) return;
      shown = ft;
      if (alt.current) alt.current.textContent = `${ft.toLocaleString("en-US")} ft`;
      if (boil.current) boil.current.textContent = `${Math.round(boilingPoint(ft))}°F`;
      if (path.current && dot.current) {
        const at = path.current.getPointAtLength(length * u);
        dot.current.setAttribute("cx", String(at.x));
        dot.current.setAttribute("cy", String(at.y));
      }
    });
  }, []);

  return (
    <div ref={root} className="altimeter" aria-hidden="true">
      <svg viewBox="0 0 96 56" width="96" height="56">
        <path ref={path} d="M3 52 L16 43 L24 45 L38 27 L45 30 L62 9 L68 13 L76 4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M76 4 L84 22 L88 20 L93 34" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" opacity=".35" />
        <circle ref={dot} r="5.5" cx="3" cy="52" />
      </svg>
      <p>
        <span ref={alt} className="altimeter-ft">0 ft</span>
        <span>
          Water boils at <span ref={boil}>212°F</span>
        </span>
      </p>
    </div>
  );
}
