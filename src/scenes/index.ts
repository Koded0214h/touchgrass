import type { WorldId } from "@/content/worlds";
import type { SceneFactory } from "./types";

/** Each world is its own chunk, fetched only when you travel there. */
export const loadScene: Record<WorldId, () => Promise<SceneFactory>> = {
  countryside: () => import("./countryside").then((m) => m.createCountryside),
  pixel: () => import("./pixel").then((m) => m.createPixel),
  storybook: () => import("./storybook").then((m) => m.createStorybook),
  dream: () => import("./dream").then((m) => m.createDream),
};
export const loadMeadow = () => import("./meadow").then((m) => m.createMeadow);
