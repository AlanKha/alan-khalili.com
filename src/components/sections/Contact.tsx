import { contactContent as c } from "../../data/content";
import { STOPS } from "../../world/stops";

export default function Contact() {
  return (
    <section id="contact" className="stop entry" data-p={STOPS.summit} aria-labelledby="contact-title">
      <div className="panel">
        <h2 id="contact-title" className="big-title">{c.title}</h2>
        <p className="subtitle">{c.invite}</p>
        <p className="description scene-only wide-only">{c.altitude}</p>
        <p className="description">{c.note}</p>
        <p className="links contact-links">
          <a className="button" href={`mailto:${c.email}`}>Email me</a>
          <a href={c.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>
        </p>
        <p className="email">{c.email}</p>
      </div>
    </section>
  );
}
