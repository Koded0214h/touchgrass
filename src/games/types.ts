import type { Sky } from "@/scenes/sky";
import type { Scene, SoundName } from "@/scenes/types";

export interface GameEnv {
  canvas: HTMLCanvasElement;
  /** The world the game is played in, for games that use it as a backdrop. */
  scene: Scene;
  /** What's overhead right now. */
  sky(): Sky;
  best(): number;
  score(n: number): void;
  /** Short status next to the score: lives, tokens. */
  stat(text: string): void;
  /** The player has worked out what to do; the hint can go. */
  begun(): void;
  over(score: number): void;
  say(text: string, x: number, y: number): void;
  sound(name: SoundName): void;
}

export interface Game {
  resize(w: number, h: number, dpr: number): void;
  restart(): void;
  frame(t: number, dt: number): void;
  down(x: number, y: number): void;
  move(x: number, y: number): void;
  up(x: number, y: number): void;
  key(code: string, down: boolean): void;
  /** Leave the world as it was found. */
  stop(): void;
}
export type GameFactory = (env: GameEnv) => Game;
