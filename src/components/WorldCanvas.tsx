import { useEffect, useRef, useState } from "react";
import type { World } from "../world/World";
import { journey } from "../journey";
import { endOpening, openingCued, openingStarted } from "../opening";

/** On a slow connection, show the page rather than wait to roll the film. */
const PATIENCE = 4000;

/**
 * Loads the 3D world after the page has rendered. If it can't run, the page
 * stays a flat, readable poster (`data-world="off"`).
 */
export default function WorldCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<World>();
  const [rolling, setRolling] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    let world: World | undefined;
    let gone = false;
    const giveUp = setTimeout(endOpening, PATIENCE);

    (async () => {
      try {
        const [{ World }] = await Promise.all([
          import("../world/World"),
          document.fonts.load("800 100px 'National Park Variable'", "Alan Khalili"),
        ]);
        if (gone || !ref.current) return;
        const intro = openingCued() && scrollY < 4;
        world = worldRef.current = new World(
          ref.current,
          {
            onProgress(p) {
              root.dataset.ink = p > 1.94 ? "light" : "dark";
              root.toggleAttribute("data-plates", p > 0.8 && p < 2.5);
              journey.set(p);
            },
            onIntroEnd() {
              setRolling(false);
              endOpening();
            },
          },
          intro,
        );
        root.dataset.world = "on";
        if (intro) {
          openingStarted();
          setRolling(true);
        } else endOpening();
        if (import.meta.env.DEV) Object.assign(window, { world });
      } catch (e) {
        console.warn("3D scene unavailable, showing the flat page.", e);
        root.dataset.world = "off";
        endOpening();
      }
      clearTimeout(giveUp);
    })();

    return () => {
      gone = true;
      clearTimeout(giveUp);
      world?.dispose();
      delete root.dataset.world;
      delete root.dataset.ink;
      root.removeAttribute("data-plates");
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
