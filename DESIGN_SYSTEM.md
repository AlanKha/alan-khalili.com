# Design system

A screen-printed park poster that moves.

## Ink

| Token | Value | Use |
|---|---|---|
| `--coffee` | `#2a1712` | Text by day |
| `--milk` | `#fff1da` | Text by night, paper |
| `--marigold` | `#f0b03f` | Page behind the scene |
| `--coral` | `#ef4f6b` | The one accent |
| `--ink`, `--paper` | follow the time of day | Text and plates |

The scene's colours change over the climb. They live in `src/world/palette.ts`, one row per time of day. Tape colours, one per problem, are in `src/world/stops.ts`.

## Shading

Every solid uses `poster()` from `src/world/poster.ts`: real lights and shadows, reduced to three flat tones with a grainy edge. No gradients, no gloss.

## Type

[National Park](https://nationalparktypeface.com), after the routed wooden signs in US parks. 800 for headings, 700 for links, 400 for text.

## Rules

- Text sits on open sky. On narrow screens it moves onto solid paper.
- Anything fixed over the rock (nav, altimeter) gets a plate.
- Each `.stop` element carries `data-p`, its place on the climb. The camera follows from that.
- With reduced motion the camera cuts between stops. Without WebGL the page is a flat poster with all the content.
