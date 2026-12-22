import { footerLinks } from "../../data/content";
import { STOPS } from "../../world/stops";

export default function Footer() {
  return (
    <footer className="stop finale" data-p={STOPS.finale}>
      <div className="finale-row">
        <a href="#top" className="again">Another cup?</a>
        <nav aria-label="Elsewhere">
          {footerLinks.map((l) => (
            <a key={l.text} href={l.href} target="_blank" rel="noreferrer">{l.text}</a>
          ))}
        </nav>
        <p>&copy; {new Date().getFullYear()} Alan Khalili</p>
      </div>
    </footer>
  );
}
