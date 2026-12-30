# Touch Grass

**Your AI needs a break. So do you.** Four little worlds to wait in while your tokens reset. [touchgrass.dev](https://touchgrass.dev)

## Games

Each world has a mini game in `src/games/`, started from the yellow button: Yeet the Agent (`yeet.ts`), Bug Hunt (`bughunt.ts`), Stack Overflow (`stack.ts`) and Rate Limited (`whale.ts`). A game implements `Game` from `types.ts` and is listed in `index.ts`. `SceneHost` runs it in place of the scenery. Best scores are kept in localStorage.

## Run it

```sh
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
npm test           # break timer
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
