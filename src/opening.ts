const KEY = "opening-seen";
const root = document.documentElement;

/**
 * Runs before the first render, so the page never flashes up ahead of the film.
 * The film is for arriving at the front door: once per visit, and not for deep
 * links or anyone who has asked for less motion.
 */
export function cueOpening() {
  if (location.pathname !== "/" || location.hash) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  try {
    if (sessionStorage.getItem(KEY)) return;
  } catch {
    return;
  }
  root.toggleAttribute("data-intro", true);
}

export const openingCued = () => root.hasAttribute("data-intro");

export function openingStarted() {
  sessionStorage.setItem(KEY, "1");
}

/** Brings the page in, whether the film finished, was skipped or never ran. */
export function endOpening() {
  root.removeAttribute("data-intro");
}
