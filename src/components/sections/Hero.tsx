import { heroContent } from "../../data/content";
import { STOPS } from "../../world/stops";

export default function Hero() {
  return (
    <>
      <section id="top" className="stop hero" data-p={STOPS.hero}>
        <h1>{heroContent.name}</h1>
        <p className="hero-line">{heroContent.hook}</p>
        <p className="hero-hint">
          <span className="hint-mouse">Go on, stir it.</span>
          <span className="hint-touch">Go on, tap it.</span> Then scroll to climb.
        </p>
      </section>
      <section className="stop entry" data-p={STOPS.intro}>
        <div className="panel">
          {heroContent.story.map((line) => (
            <p key={line} className="story-line">
              {line}
            </p>
          ))}
          <p className="story-cue">{heroContent.cue}</p>
        </div>
      </section>
    </>
  );
}
