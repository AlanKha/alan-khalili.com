# alan-khalili.com

My portfolio: a mountain standing in a latte. The page is one scroll, and the scroll is the climb.

- **The cup.** My name is poured in milk on a real-time fluid simulation. Stir it with the cursor and it settles back.
- **The wall.** Jobs and projects are numbered boulder problems. A small climber reaches from hold to hold as you scroll. Every ledge has a small working scene for the job or project beside it: a vault that opens, a keyboard you can type on. Click the rock for chalk.
- **The top.** An espresso machine, and how to reach me.

The altimeter's boiling points are real physics. The mountain is not a real mountain.

## Stack

React, TypeScript, Vite, Tailwind CSS and [three.js](https://threejs.org). Everything in the scene is generated in code; there are no models or textures to download.

## Layout

| Path | What it does |
|---|---|
| `src/data/content.ts` | All copy: jobs, projects, links |
| `src/world/stops.ts` | Where each piece of content sits on the climb |
| `src/world/World.ts` | Renderer, camera, scroll and input |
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
