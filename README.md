# alan-khalili.com

My portfolio: a mountain standing in a latte. The page is one scroll, and the scroll is the climb.

- **The cup.** My name is poured in milk on a real-time fluid simulation. Stir it with the cursor and it settles back.
- **The wall.** Jobs and projects are numbered boulder problems. A small climber reaches from hold to hold as you scroll. Every ledge has a small working scene for the job or project beside it: a vault that opens, a keyboard you can type on. Click anywhere for chalk.
- **The top.** An espresso machine, and how to reach me.

The altimeter's boiling points are real physics. The mountain is not a real mountain.

## Stack

React, TypeScript, Vite and [three.js](https://threejs.org). Everything in the scene is generated in code; there are no models or textures to download.

## Speed

- A loading screen, inline in `index.html`, fills a mug while the scene is built. It gives up after 9 seconds and shows the page without the scene, which fades in when it's ready.
- The scene is built in 10ms slices so the page never locks up. Every shader is compiled and drawn once before the screen lifts, so nothing stutters on first sight.
- Still parts of a prop are merged into one mesh (`Kit.bake`). Call it last, and pass it the parts that move.
- Resolution steps down on devices that can't keep up, and comes back if that didn't help.

## Layout

| Path | What it does |
|---|---|
| `src/data/content.ts` | All copy: jobs, projects, links |
| `src/world/stops.ts` | Where each piece of content sits on the climb |
| `src/world/World.ts` | Renderer, camera, scroll and input |
| `src/world/assemble.ts` | Builds the scene in slices. The order matters: builders share a seeded random sequence |
| `src/world/quality.ts` | Lowers resolution on slow devices |
| `src/world/kit.ts` | Coloured solids for props, and merging them |
| `src/world/mountain.ts` | The shape of the peak, and the route up it |
| `src/world/climber.ts` | Holds and the climber's movement |
| `src/world/fluid.ts` | Coffee simulation and milk lettering |
| `src/world/ledges.ts` | The scene on each ledge |
| `src/world/intro.ts` | The opening film: shot timings, pours and camera |
| `src/opening.ts` | When the film plays: once per visit, never for deep links or reduced motion |
| `src/world/machine.ts` | The espresso machine, used in the film and at the top |
| `src/world/props.ts` | Mug, coffee, table |
| `src/world/palette.ts`, `poster.ts`, `sky.ts` | Time of day and the screen-print look |

To add a job or project, add it to `content.ts`, give it a stop in `stops.ts`, and a prop in the `PROPS` list in `ledges.ts`.

## Running it

```sh
npm install
npm run dev
```

`npm run build` type-checks and builds; `npm run lint` lints.
