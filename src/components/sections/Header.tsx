import { menuItems } from "../../data/content";

export default function Header() {
  return (
    <header className="site-header">
      <a href="/#top" className="site-name" aria-label="Alan Khalili, back to top">
        <span className="wide-only">Alan Khalili</span>
        <span className="narrow-only">AK</span>
      </a>
      <nav aria-label="Main">
        {menuItems.map((m) => (
          <a key={m.text} href={m.href} {...(m.isExternal && { target: "_blank", rel: "noopener noreferrer" })}>
            {m.text}
          </a>
        ))}
      </nav>
    </header>
  );
}
