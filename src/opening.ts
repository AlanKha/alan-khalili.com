const KEY = "opening-seen";

/**
 * The film is for arriving at the front door: once per visit, and not for deep
 * links, anyone who has asked for less motion, or anyone already scrolling.
 */
export function wantsOpening() {
  if (location.hash || scrollY > 4) return false;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  try {
    return !sessionStorage.getItem(KEY);
  } catch {
    return false;
  }
}

export function openingStarted() {
  sessionStorage.setItem(KEY, "1");
}
