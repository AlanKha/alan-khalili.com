import { useEffect, useRef, useState } from "react";
import type { World } from "../world/World";
import { journey } from "../journey";
import { openingStarted, wantsOpening } from "../opening";

/** How long the loading screen may hold the page back, in ms from the first request. */
const PATIENCE = 9000;

const root = document.documentElement;
const setInk = (ink: string) => root.dataset.ink !== ink && (root.dataset.ink = ink);

/**
 * Builds the 3D world behind the loading screen (see index.html), then lifts it.
 * If the world can't run, the page is a flat, readable poster
 * (`data-world="off"`). If it is only slow, the page comes first and the world
 * fades in behind it.
 */
export default function WorldCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<World>();
  const [rolling, setRolling] = useState(false);

  useEffect(() => {
    let world: World | undefined;
    let gone = false;
    const reveal = () => root.removeAttribute("data-loading");
    const giveUp = setTimeout(reveal, PATIENCE - performance.now());

    (async () => {
      try {
        const [{ World }] = await Promise.all([
          import("../world/World"),
          document.fonts.load("800 100px 'National Park Variable'", "Alan Khalili"),
        ]);
        if (gone || !ref.current) return;
        const film = wantsOpening();
        const made = await World.create(ref.current, {
          film,
          onLoad: (x) => root.style.setProperty("--brewed", x.toFixed(3)),
          onProgress(p) {
            setInk(p > 1.94 ? "light" : "dark");
            root.toggleAttribute("data-plates", p > 0.8 && p < 2.5);
            journey.set(p);
          },
          onIntroEnd() {
            setRolling(false);
            root.removeAttribute("data-intro");
          },
        });
        if (gone) return made.dispose();
        world = worldRef.current = made;
        if (import.meta.env.DEV) Object.assign(window, { world });

        // Too late for a film if the page has already been handed over.
        if (film && root.hasAttribute("data-loading") && scrollY < 4) {
          openingStarted();
          root.setAttribute("data-intro", "");
          setRolling(true);
        } else made.skipIntro();
        made.start();
        root.dataset.world = "on";
      } catch (e) {
        console.warn("3D scene unavailable, showing the flat page.", e);
        root.dataset.world = "off";
      }
      clearTimeout(giveUp);
      reveal();
    })();

    return () => {
      gone = true;
      clearTimeout(giveUp);
      world?.dispose();
      delete root.dataset.world;
      delete root.dataset.ink;
      root.removeAttribute("data-plates");
      root.removeAttribute("data-intro");
    };
  }, []);

  return (
    <>
      <canvas ref={ref} className="world" aria-hidden="true" />
      {rolling && (
        <button type="button" className="skip" onClick={() => worldRef.current?.skipIntro()}>
          Skip intro
        </button>
      )}
    </>
  );
}
