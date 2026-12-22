/**
 * Where each piece of content sits on the journey.
 * 0 looking into the mug, 1 foot of the wall, 2 summit, 3 pulled all the way back.
 */
export const STOPS = {
  hero: 0,
  intro: 0.55,
  experience: [1.08, 1.19, 1.3, 1.42, 1.54],
  projects: [1.65, 1.74, 1.83],
  logbook: 1.89,
  summit: 2,
  finale: 3,
} as const;

/** Tape colour for each problem, matching the holds around it. */
export const TAPE = ["#ef4f6b", "#1fa39a", "#f7c325", "#5a63d8", "#ff7a2f", "#2f8fe0", "#e84fa0", "#7cbf3a"];
