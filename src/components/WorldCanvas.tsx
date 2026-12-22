import { useEffect, useRef } from "react";
import type { World } from "../world/World";
import { journey } from "../journey";

/**
 * Loads the 3D world after the page has rendered. If it can't run, the page
 * stays a flat, readable poster (`data-world="off"`).
 */
export default function WorldCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    let world: World | undefined;
    let gone = false;

    (async () => {
      try {
        const [{ World }] = await Promise.all([
          import("../world/World"),
          document.fonts.load("800 100px 'National Park Variable'", "Alan Khalili"),
        ]);
        if (gone || !ref.current) return;
        world = new World(ref.current, {
          onProgress(p) {
            root.dataset.ink = p > 1.94 ? "light" : "dark";
            root.toggleAttribute("data-plates", p > 0.8 && p < 2.5);
            journey.set(p);
          },
        });
        root.dataset.world = "on";
        if (import.meta.env.DEV) Object.assign(window, { world });
      } catch (e) {
        console.warn("3D scene unavailable, showing the flat page.", e);
        root.dataset.world = "off";
      }
    })();

    return () => {
      gone = true;
      world?.dispose();
      delete root.dataset.world;
      delete root.dataset.ink;
      root.removeAttribute("data-plates");
    };
  }, []);

  return <canvas ref={ref} className="world" aria-hidden="true" />;
}
