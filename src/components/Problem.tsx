import type { ReactNode } from "react";
import { TAPE } from "../world/stops";

interface ProblemProps {
  id?: string;
  p: number;
  /** Position on the wall, matching the taped number in the scene. */
  number: number;
  title: string;
  subtitle?: string;
  meta?: string;
  description: string;
  ledge: string;
  right?: boolean;
  /** Section heading, on the first problem of a section. */
  heading?: string;
  children: ReactNode;
}

/** One problem on the wall: a job or a project. */
export default function Problem(o: ProblemProps) {
  return (
    <article id={o.id} className={`stop entry ${o.right ? "entry-right" : ""}`} data-p={o.p}>
      <div className="panel">
        {o.heading && <h2 className="section-title">{o.heading}</h2>}
        <div className="problem-head">
          <span className="tape" style={{ background: TAPE[o.number - 1] }} data-dark={o.number === 3 || undefined} aria-hidden="true">
            {o.number}
          </span>
          <h3>{o.title}</h3>
        </div>
        {o.subtitle && <p className="subtitle">{o.subtitle}</p>}
        {o.meta && <p className="meta">{o.meta}</p>}
        <p className="description">{o.description}</p>
        <p className="links">{o.children}</p>
        <p className="ledge scene-only">{o.ledge}</p>
      </div>
    </article>
  );
}
