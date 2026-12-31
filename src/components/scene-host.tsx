"use client";

import { useEffect, useRef, useState } from "react";
import { ambience } from "@/audio/ambience";
import { density, easeOff } from "@/lib/resolution";
import { useStill } from "@/lib/store";
import type { Game, GameEnv, GameFactory } from "@/games/types";
import { type Sky, skyNow } from "@/scenes/sky";
import type { Scene, SceneFactory, Spot } from "@/scenes/types";
import { murmur } from "./murmurs";
import { useArrive } from "./travel";

interface Props {
  load: () => Promise<SceneFactory>;
  /** Painted behind the canvas while loading, and instead of it if a scene can't run. */
  poster?: string;
  alt: string;
  /** Renders a second canvas above `children`, which end up inside the scene. */
  layered?: boolean;
  /** Pixel art renders at low resolution and must not be smoothed. */
  crisp?: boolean;
  /** The scene couldn't run here, so nothing that needs it can either. */
  onFail?: () => void;
  /** The world's mini game. `run` is 0 when nobody is playing, and goes up by one per attempt. */
  game?: { load: () => Promise<GameFactory>; run: number; on: Pick<GameEnv, "best" | "score" | "stat" | "begun" | "over"> };
  children?: React.ReactNode;
}

const UI = "a,button,input,label,[data-ui]";
/** Scene time to freeze at when motion is off: clouds and gusts are mid-way through something. */
const STILL_AT = 12;

/** Runs a scene: sizing, the frame loop, pausing, input, adaptive resolution and keyboard access. */
export function SceneHost({ load, poster, alt, layered, crisp, onFail, game, children }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Scene | null>(null);
  const redraw = useRef<() => void>(() => {});
  const still = useStill();
  const stillRef = useRef(still);
  const arrive = useArrive();
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [actions, setActions] = useState<{ kind: string; label: string }[]>([]);
  const play = useRef<Game | null>(null);
  const made = useRef<Game | null>(null);
  const gameRef = useRef(game);
  const failRef = useRef(onFail);
  const sky = useRef<Sky | null>(null);
  const [dark, setDark] = useState(false);
  const box = useRef({ w: 0, h: 0, cap: 1 });
  const focused = useRef<{ kind: string; el: HTMLElement } | null>(null);

  useEffect(() => {
    stillRef.current = still;
    redraw.current();
  }, [still]);

  useEffect(() => {
    gameRef.current = game;
    failRef.current = onFail;
  });
  const run = game?.run ?? 0;
  const loaded = state === "ready";
  // Fetch the game early, so it starts the moment it's asked for.
  useEffect(() => {
    if (loaded) gameRef.current?.load().catch(() => {});
  }, [loaded]);
  useEffect(() => {
    if (!run || !loaded) return;
    let dead = false;
    void gameRef.current!.load().then((make) => {
      if (dead || !scene.current) return;
      const on = <K extends "score" | "stat" | "begun" | "over">(k: K) => ((...a: never[]) => (gameRef.current!.on[k] as (...a: never[]) => void)(...a)) as GameEnv[K];
      made.current ??= make({
        canvas: main.current!,
        scene: scene.current,
        sky: () => sky.current!,
        best: () => gameRef.current!.on.best(),
        score: on("score"), stat: on("stat"), begun: on("begun"), over: on("over"),
        say: (text, x, y) => murmur.shout(text, x, y),
        sound: (n) => ambience.effect(n),
      });
      const { w, h, cap } = box.current;
      made.current.resize(w, h, cap);
      made.current.restart();
      play.current = made.current;
    });
    return () => {
      dead = true;
      play.current?.stop();
      play.current = null;
      redraw.current();
    };
  }, [run, loaded]);
  useEffect(() => {
    if (!run) return;
    const key = (e: KeyboardEvent) => {
      if (!["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) return;
      if (e.target instanceof Element && e.target.closest("a,button,input")) return;
      e.preventDefault();
      if (!e.repeat || e.code !== "Space") play.current?.key(e.code, e.type === "keydown");
    };
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
    };
  }, [run]);

  useEffect(() => {
    const el = root.current!;
    let dead = false;
    let raf = 0;
    let w = 0, h = 0;
    let time = STILL_AT;
    let prev = 0;
    let looked = 0;
    sky.current = skyNow();
    let cap = 1;
    let spent = 0, frames = 0;
    let s: Scene | null = null;
    let cleanup = () => {};

    const size = () => {
      if (!s) return;
      w = el.clientWidth;
      h = el.clientHeight;
      if (!w || !h) return;
      const canvases = [main.current, front.current].filter((cv) => cv !== null);
      cap = density(canvases.reduce((sum, cv) => sum + cv.clientWidth * cv.clientHeight, 0));
      for (const cv of canvases) {
        cv.width = Math.round(cv.clientWidth * cap);
        cv.height = Math.round(cv.clientHeight * cap);
      }
      frames = -12; // let the new size settle before judging it
      spent = 0;
      s.resize(w, h, cap);
      box.current = { w, h, cap };
      made.current?.resize(w, h, cap);
      if (stillRef.current) s.frame(time, 0, sky.current!);
    };

    const fail = (e: unknown) => {
      console.warn("Scene unavailable, showing the still picture instead.", e);
      cancelAnimationFrame(raf);
      cleanup();
      s = scene.current = null;
      if (dead) return;
      setState("failed");
      arrive();
      failRef.current?.();
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!s) return;
      const gap = now - prev;
      if (gap < 14) return; // 60fps is plenty, even on a 120Hz screen
      prev = now;
      // Starting a game is asking for motion, so it runs even when the scenery is paused.
      const g = play.current;
      if (stillRef.current && !g) return;
      const dt = Math.min(gap / 1000, 0.05);
      time += dt;
      if (now - looked > 1000) {
        looked = now;
        sky.current = skyNow();
      }
      try {
        if (g) g.frame(time, dt);
        else s.frame(time, dt, sky.current!);
      } catch (e) {
        return fail(e);
      }
      place();
      // If this device can't keep up, spend fewer pixels rather than drop frames.
      if (gap > 1000) return;
      if (++frames > 0) spent += gap;
      if (frames > 0 && spent > 900) {
        const mean = spent / frames;
        const before = cap;
        frames = spent = 0;
        if (!crisp && mean > 21 && easeOff(mean)) {
          size();
          if (cap === before) frames = -600;
        }
      }
    };

    const place = () => {
      const f = focused.current;
      const spot = f && s?.spots().find((q) => q.id.split("-")[0] === f.kind);
      if (f && spot) f.el.style.transform = `translate(${spot.x - 28}px, ${spot.y - 28}px)`;
    };

    const local = (e: PointerEvent) => {
      const b = el.getBoundingClientRect();
      return { x: e.clientX - b.left, y: e.clientY - b.top };
    };
    const hit = (p: { x: number; y: number }, touch: boolean): Spot | null => {
      let best: Spot | null = null;
      let score = 1;
      for (const q of s!.spots()) {
        const d = Math.hypot(q.x - p.x, q.y - p.y) / (q.r + (touch ? 10 : 0));
        if (d < score) [best, score] = [q, d];
      }
      return best;
    };
    const overUi = (e: Event) => e.target instanceof Element && !!e.target.closest(UI);
    const move = (e: PointerEvent) => {
      if (!s) return;
      const p = local(e);
      if (play.current) {
        el.style.cursor = crisp ? "none" : "";
        return play.current.move(p.x, p.y);
      }
      s.pointer(p);
      if (e.pointerType === "mouse") el.style.cursor = !overUi(e) && hit(p, false) ? "pointer" : "";
    };
    const down = (e: PointerEvent) => {
      if (!s || overUi(e)) return;
      const p = local(e);
      if (play.current) {
        el.setPointerCapture(e.pointerId);
        return play.current.down(p.x, p.y);
      }
      s.pointer(p);
      const spot = hit(p, e.pointerType !== "mouse");
      if (spot) s.poke(spot.id, p.x, p.y);
      else s.tap?.(p.x, p.y);
      if (stillRef.current) s.frame(time, 0, sky.current!);
    };
    const leave = (e: PointerEvent) => {
      if (play.current) {
        const p = local(e);
        if (e.type !== "pointerleave") play.current.up(p.x, p.y);
        return;
      }
      if (e.type === "pointerup" && e.pointerType === "mouse") return;
      s?.pointer(null);
    };

    load()
      .then((make) => {
        if (dead) return;
        s = scene.current = make({
          canvas: main.current!,
          front: front.current ?? undefined,
          discover: (id, x, y) => {
            // Speak from above whatever was touched, not on top of it.
            const q = s?.spots().find((p) => p.id.split("-")[0] === id && Math.hypot(p.x - x, p.y - y) <= p.r + 12);
            murmur.discover(id, x, q ? Math.min(y, q.y - q.r * 0.7) : y);
          },
          sound: (n) => ambience.effect(n),
        });
        size();
        s.frame(time, 0, sky.current!);
        const kinds = new Map(s.spots().map((q) => [q.id.split("-")[0], q.label]));
        setActions([...kinds].map(([kind, label]) => ({ kind, label })));
        setDark(sky.current!.night > 0.5);
        setState("ready");
        arrive();
        redraw.current = () => s?.frame(time, 0, sky.current!);

        let queued = 0;
        const ro = new ResizeObserver(() => {
          if (el.clientWidth === w && el.clientHeight === h) return;
          clearTimeout(queued);
          queued = window.setTimeout(size, 120);
        });
        ro.observe(el);
        // While still, the sun goes on moving.
        const slowly = setInterval(() => {
          if (!stillRef.current || play.current || !s) return;
          sky.current = skyNow();
          s.frame(time, 0, sky.current);
        }, 60_000);
        el.addEventListener("pointermove", move);
        el.addEventListener("pointerdown", down);
        el.addEventListener("pointerup", leave);
        el.addEventListener("pointerleave", leave);
        el.addEventListener("pointercancel", leave);
        const lost = (e: Event) => fail(e);
        main.current!.addEventListener("webglcontextlost", lost);
        const canvas = main.current!;
        cleanup = () => {
          ro.disconnect();
          clearTimeout(queued);
          clearInterval(slowly);
          canvas.removeEventListener("webglcontextlost", lost);
          el.removeEventListener("pointermove", move);
          el.removeEventListener("pointerdown", down);
          el.removeEventListener("pointerup", leave);
          el.removeEventListener("pointerleave", leave);
          el.removeEventListener("pointercancel", leave);
        };
        raf = requestAnimationFrame(loop); // rAF stops by itself in hidden tabs
      })
      .catch(fail);

    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      cleanup();
      s?.dispose();
      scene.current = made.current = play.current = null;
      redraw.current = () => {};
    };
  }, [load, arrive, crisp]);

  const poke = (kind: string) => {
    const spot = scene.current?.spots().find((q) => q.id.split("-")[0] === kind);
    if (!spot) return;
    scene.current!.poke(spot.id, spot.x, spot.y);
    redraw.current();
  };

  return (
    <div
      ref={root}
      className="relative size-full overflow-hidden bg-mint bg-cover bg-center select-none"
      style={{ touchAction: layered ? "pan-y" : "none", backgroundImage: poster && state === "failed" ? `url(${poster})` : undefined }}
    >
      <canvas
        ref={main}
        role="img"
        aria-label={dark && !layered ? `${alt} It’s night, with a moon and stars.` : alt}
        className={`absolute inset-0 size-full transition-opacity duration-500 ${state === "ready" ? "opacity-100" : "opacity-0"} ${crisp ? "[image-rendering:pixelated]" : ""}`}
      />
      {children}
      {layered && <canvas ref={front} aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] w-full" />}
      {actions.length > 0 && !run && (
        <ul aria-label="Things you can touch" className="pointer-events-none absolute inset-0 overflow-hidden">
          {actions.map((a) => (
            <li key={a.kind}>
              <button
                type="button"
                onClick={() => poke(a.kind)}
                onFocus={(e) => {
                  focused.current = { kind: a.kind, el: e.currentTarget };
                  const spot = scene.current?.spots().find((q) => q.id.split("-")[0] === a.kind);
                  if (spot) e.currentTarget.style.transform = `translate(${spot.x - 28}px, ${spot.y - 28}px)`;
                }}
                onBlur={() => (focused.current = null)}
                className="absolute top-0 left-0 size-14 rounded-full opacity-0 focus-visible:opacity-100"
              >
                <span className="sr-only">{a.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
