import { heroContent } from "../../data/content";
import { STOPS } from "../../world/stops";

export default function Hero() {
  return (
    <>
      <section id="top" className="stop hero" data-p={STOPS.hero}>
        <h1>{heroContent.name}</h1>
        <p className="hero-line">{heroContent.highlight}</p>
        <p className="hero-hint">
          <span className="hint-mouse">Go on, stir it.</span>
          <span className="hint-touch">Go on, tap it.</span> Then scroll to climb.
        </p>
      </section>
      <section className="stop entry" data-p={STOPS.intro}>
        <div className="panel">
          <p className="intro-line">{heroContent.intro}</p>
        </div>
      </section>
    </>
  );
}
