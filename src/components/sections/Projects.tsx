import { experiences, projects } from "../../data/content";
import { STOPS } from "../../world/stops";
import Problem from "../Problem";

export default function Projects() {
  return (
    <section aria-label="Projects">
      {projects.map((project, i) => (
        <Problem
          key={project.id}
          id={i === 0 ? "projects" : undefined}
          heading={i === 0 ? "Projects" : undefined}
          p={STOPS.projects[i]}
          number={experiences.length + i + 1}
          title={project.title}
          description={project.description}
          ledge={project.ledge}
          right
        >
          <a href={project.link} target="_blank" rel="noopener noreferrer">
            {new URL(project.link).hostname}
          </a>
          {project.githubLink && (
            <a href={project.githubLink} target="_blank" rel="noopener noreferrer">
              Source on GitHub
            </a>
          )}
        </Problem>
      ))}
    </section>
  );
}
