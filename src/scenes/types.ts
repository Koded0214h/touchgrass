import type { Sky } from "./sky";

/** Something in a world that reacts when you touch it. */
export interface Spot {
  id: string;
  /** Accessible name, phrased as the action: "Poke the frog". */
  label: string;
  x: number;
  y: number;
  r: number;
}

export type SoundName = "plop" | "croak" | "rustle" | "chirp" | "chime" | "purr" | "knock" | "whale" | "rain" | "blip" | "boing" | "thud" | "whoosh" | "coin" | "zap" | "fail" | "punch" | "smash" | "bell" | "rumble";

export interface SceneEnv {
  /** Main canvas. */
  canvas: HTMLCanvasElement;
  /** Optional second canvas that sits above DOM content (the landing page grass). */
  front?: HTMLCanvasElement;
  /** A spot was touched. The host decides what, if anything, to say about it. */
  discover(spot: string, x: number, y: number): void;
  sound(name: SoundName): void;
}

export interface Scene {
  resize(w: number, h: number, dpr: number): void;
  /**
   * Advance and draw. `t` is seconds of scene time, `dt` the step (0 when motion
   * is paused), `sky` is what's overhead right now.
   */
  frame(t: number, dt: number, sky: Sky): void;
  /** Pointer position in CSS pixels, or null when it leaves. */
  pointer(p: { x: number; y: number } | null): void;
  spots(): Spot[];
  poke(id: string, x: number, y: number): void;
  /** Touching nothing in particular. */
  tap?(x: number, y: number): void;
  dispose(): void;
}

export type SceneFactory = (env: SceneEnv) => Scene;
