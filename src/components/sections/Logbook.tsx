import { useGithubRepos } from "../../hooks/useGithubRepos";
import { STOPS } from "../../world/stops";

const GITHUB = "https://github.com/AlanKha";

/** The rest of the repos, most recently touched first. */
export default function Logbook() {
  const { repos } = useGithubRepos("AlanKha");
  const recent = repos
    .filter((r) => !r.private && r.name !== "AlanKha")
    .sort((a, b) => (b.pushed_at ?? "").localeCompare(a.pushed_at ?? ""))
    .slice(0, 12);

  return (
    <section className="stop entry entry-right" data-p={STOPS.logbook} aria-labelledby="logbook-title">
      <div className="panel">
        <h2 id="logbook-title" className="section-title">Also in the logbook</h2>
        <ul className="logbook">
          {recent.map((r) => (
            <li key={r.id}>
              <a href={`${GITHUB}/${r.name}`} target="_blank" rel="noopener noreferrer">{r.name}</a>
              {r.language && <span>{r.language}</span>}
            </li>
          ))}
        </ul>
        <p className="links">
          <a href={GITHUB} target="_blank" rel="noopener noreferrer">Everything on GitHub</a>
        </p>
      </div>
    </section>
  );
}
