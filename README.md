# Touch Grass

**Your AI needs a break. So do you.** Four little worlds to wait in while your tokens reset. [touchgrass.dev](https://touchgrass.dev)

## The sky

The worlds, their games and the arena keep the visitor's own time: sunrise, golden hour, dusk, then stars and the moon in its real phase. It's all worked out from their clock in `src/scenes/sky.ts`, with no location asked for, so the sun rises at 6:30 and sets at 18:30 everywhere.

To see another time, add `?hour=22` to a world's address.

## The arena

`/arena` is the Grass Cup: eight parody AIs, knockout rounds, and you throwing sheep from the sidelines. The countryside hosts the quarter-final, the pixel or storybook world the semi-final, and the dream world the final. It all runs in the browser, and no AI is called.

- `src/arena/fighters.ts`: who they are, how they fight and what they say
- `src/arena/sim.ts`: the fight itself, seeded and free of drawing
- `src/arena/cup.ts`: the bracket. Matches you don't play are still fought, without being drawn
- `src/arena/puppet.ts`, `cast.ts`, `ink.ts`: poses, each fighter's drawing, and the pens they share
- `src/arena/stage.ts`: camera, effects, speech and sound, on a canvas over the world's own

To add a fighter, add an entry in `fighters.ts` and a drawing in `cast.ts`. The bracket holds eight. `npm test` plays every pairing, about 1,000 fights, and fails if anyone wins less than 40% or more than 60%, so adjust `power` until it passes.

## Games

Each world has a mini game in `src/games/`, started from the yellow button: Yeet the Agent (`yeet.ts`), Bug Hunt (`bughunt.ts`), Stack Overflow (`stack.ts`) and Rate Limited (`whale.ts`). A game implements `Game` from `types.ts` and is listed in `index.ts`. `SceneHost` runs it in place of the scenery. Best scores are kept in localStorage.

## Run it

```sh
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
npm test           # timer, sky and arena
npm run lint && npm run typecheck
```

Every page is static and there is no backend. Set `NEXT_PUBLIC_SITE_URL` at build time if the site isn't on touchgrass.dev, so link previews resolve.

## Where things are

| | |
|---|---|
| `src/content/messages.ts` | Every line the site can say, and how often. Add to a list and it shows up. |
| `src/content/worlds.ts` | World names, taglines and descriptions. |
| `src/scenes/` | One file per world, plus the landing `meadow.ts`. All art is drawn in code. |
| `src/audio/ambience.ts` | All sound, synthesised live. |
| `src/lib/timer.ts` | Timer logic, based on timestamps so refreshes and sleep can't break it. |
| `src/lib/resolution.ts` | Picks scene resolution to suit the device. |
| `src/components/` | Screens, the grass transition, and the scene host. |

A scene implements the small `Scene` interface in `src/scenes/types.ts`; `scene-host.tsx` handles sizing, pausing, input, reduced motion and keyboard access for it. After changing how a scene looks, re-shoot its picker preview with `scripts/posters.mjs`.
