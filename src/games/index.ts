import type { WorldId } from "@/content/worlds";
import type { GameFactory } from "./types";

export interface GameInfo {
  name: string;
  hint: string;
  /** Turns a score into words. */
  result: (n: number) => string;
  brag: (n: number) => string;
  load: () => Promise<GameFactory>;
}

export const GAMES: Record<WorldId, GameInfo> = {
  countryside: {
    name: "Yeet the Agent",
    hint: "Drag back and let go. Tap in the air to burn a token.",
    result: (n) => `${n} m`,
    brag: (n) => `I yeeted my AI agent ${n} metres. It said I was absolutely right.`,
    load: () => import("./yeet").then((m) => m.createYeet),
  },
  pixel: {
    name: "Bug Hunt",
    hint: "Shoot the bugs before they ship to prod. Ducks are features.",
    result: (n) => `${n} points`,
    brag: (n) => `I scored ${n} squashing bugs, which is more than I managed at work.`,
    load: () => import("./bughunt").then((m) => m.createBugHunt),
  },
  storybook: {
    name: "Stack Overflow",
    hint: "Tap to drop. Line it up.",
    result: (n) => `${n} ${n === 1 ? "floor" : "floors"}`,
    brag: (n) => `I stacked ${n} floors before my stack overflowed.`,
    load: () => import("./stack").then((m) => m.createStack),
  },
  dream: {
    name: "Rate Limited",
    hint: "Steer the whale. Tap to barrel roll through signs.",
    result: (n) => `${n} points`,
    brag: (n) => `I rode a whale through ${n} points of rate limits and meetings.`,
    load: () => import("./whale").then((m) => m.createWhaleRide),
  },
};
