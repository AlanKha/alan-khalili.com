import { climbOrder, experiences } from "../../data/content";
import { STOPS } from "../../world/stops";
import Problem from "../Problem";

export default function Experience() {
  const jobs = climbOrder.flatMap((id) => experiences.find((e) => e.id === id) ?? []);
  return (
    <section aria-label="Experience">
      {jobs.map((job, i) => {
        const cut = job.title.lastIndexOf(", ");
        return (
          <Problem
            key={job.id}
            id={i === 0 ? "experience" : undefined}
            heading={i === 0 ? "Experience" : undefined}
            p={STOPS.experience[i]}
            number={i + 1}
            title={job.title.slice(cut + 2)}
            subtitle={job.title.slice(0, cut)}
            meta={[job.period, job.location].filter(Boolean).join(", ")}
            description={job.description}
            ledge={job.ledge}
          >
            <a href={job.link} target="_blank" rel="noopener noreferrer">
              {new URL(job.link).hostname.replace("www.", "")}
            </a>
          </Problem>
        );
      })}
    </section>
  );
}
