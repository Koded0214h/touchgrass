import { useSyncExternalStore } from "react";
import type { WorldId } from "@/content/worlds";
import { type Minutes, type Timer, DURATIONS, idle, parse as parseTimer, settle } from "./timer";
import * as T from "./timer";

/** A value mirrored to localStorage and shared between tabs. */
function persisted<V>(key: string, initial: V, parse: (raw: string | null) => V) {
  let value = initial;
  let loaded = false;
  const subs = new Set<() => void>();
  const notify = () => subs.forEach((f) => f());
  const load = () => {
    if (loaded || typeof window === "undefined") return;
    loaded = true;
    try {
      value = parse(localStorage.getItem(key));
    } catch {}
    window.addEventListener("storage", (e) => {
      if (e.key === key || e.key === null) {
        value = parse(e.newValue);
        notify();
      }
    });
  };
  const get = () => {
    load();
    return value;
  };
  return {
    get,
    set(next: V) {
      load();
      if (next === value) return;
      value = next;
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {}
      notify();
    },
    subscribe(f: () => void) {
      subs.add(f);
      return () => void subs.delete(f);
    },
    initial,
  };
}

export interface Prefs {
  world: WorldId | null;
  minutes: Minutes;
  sound: boolean;
  volume: number;
  /** auto follows the operating system's reduced-motion setting. */
  motion: "auto" | "on" | "off";
}
const defaults: Prefs = { world: null, minutes: 10, sound: false, volume: 0.6, motion: "auto" };
const WORLD_IDS: WorldId[] = ["countryside", "pixel", "storybook", "dream"];

export const prefs = persisted<Prefs>("touchgrass:prefs", defaults, (raw) => {
  try {
    const p = JSON.parse(raw ?? "{}") ?? {};
    return {
      world: WORLD_IDS.includes(p.world) ? p.world : null,
      minutes: DURATIONS.includes(p.minutes) ? p.minutes : defaults.minutes,
      sound: p.sound === true,
      volume: typeof p.volume === "number" && p.volume >= 0 && p.volume <= 1 ? p.volume : defaults.volume,
      motion: p.motion === "on" || p.motion === "off" ? p.motion : "auto",
    };
  } catch {
    return defaults;
  }
});
export const setPrefs = (patch: Partial<Prefs>) => prefs.set({ ...prefs.get(), ...patch });
export const usePrefs = () => useSyncExternalStore(prefs.subscribe, prefs.get, () => prefs.initial);

/** Best score in each world's game. */
type Bests = Partial<Record<WorldId, number>>;
const bestStore = persisted<Bests>("touchgrass:best", {}, (raw) => {
  try {
    const b = JSON.parse(raw ?? "{}") ?? {};
    return Object.fromEntries(WORLD_IDS.filter((id) => Number.isFinite(b[id]) && b[id] > 0).map((id) => [id, b[id]]));
  } catch {
    return {};
  }
});
export const best = {
  get: (id: WorldId) => bestStore.get()[id] ?? 0,
  /** Returns true if this beat the old one. */
  offer(id: WorldId, n: number) {
    if (n <= best.get(id)) return false;
    bestStore.set({ ...bestStore.get(), [id]: n });
    return true;
  },
};
export const useBest = (id: WorldId) => useSyncExternalStore(bestStore.subscribe, bestStore.get, () => bestStore.initial)[id] ?? 0;

/** Fights and cups won, by fighter. */
type Count = Partial<Record<string, number>>;
export interface Tally { wins: Count; cups: Count }
const blank: Tally = { wins: {}, cups: {} };
const counts = (v: unknown): Count =>
  Object.fromEntries(Object.entries(v && typeof v === "object" ? v : {}).filter((e): e is [string, number] => Number.isInteger(e[1]) && e[1] > 0));
const tallyStore = persisted<Tally>("touchgrass:arena", blank, (raw) => {
  try {
    const v = JSON.parse(raw ?? "{}") ?? {};
    return { wins: counts(v.wins), cups: counts(v.cups) };
  } catch {
    return blank;
  }
});
export const tally = {
  add(what: keyof Tally, id: string) {
    const v = tallyStore.get();
    tallyStore.set({ ...v, [what]: { ...v[what], [id]: (v[what][id] ?? 0) + 1 } });
  },
};
export const useTally = () => useSyncExternalStore(tallyStore.subscribe, tallyStore.get, () => tallyStore.initial);

const timerStore = persisted<Timer>("touchgrass:timer", idle, (raw) => settle(parseTimer(raw), Date.now()));
export const timer = {
  get: timerStore.get,
  start: (m: number) => timerStore.set(T.start(m, Date.now())),
  pause: () => timerStore.set(T.pause(timerStore.get(), Date.now())),
  resume: () => timerStore.set(T.resume(timerStore.get(), Date.now())),
  reset: () => timerStore.set(idle),
  settle: () => timerStore.set(settle(timerStore.get(), Date.now())),
  progress: () => T.progress(timerStore.get(), Date.now()),
};
export const useTimer = () => useSyncExternalStore(timerStore.subscribe, timerStore.get, () => idle);

const second = () => Math.floor(Date.now() / 250);
/** Re-renders a few times a second while a break is running, and settles it at the end. */
export function useRemaining(): number {
  const t = useTimer();
  const running = t.status === "running";
  useSyncExternalStore(
    running ? tick : never,
    running ? second : zero,
    zero,
  );
  // eslint-disable-next-line react-hooks/purity -- the subscription above is what makes reading the clock here safe
  return T.remaining(t, Date.now());
}
const zero = () => 0;
const never = () => () => {};
const tick = (f: () => void) => {
  const run = () => {
    timer.settle();
    f();
  };
  const id = setInterval(run, 250);
  document.addEventListener("visibilitychange", run);
  return () => {
    clearInterval(id);
    document.removeEventListener("visibilitychange", run);
  };
};

const QUERY = "(prefers-reduced-motion: reduce)";
const osReduced = () => matchMedia(QUERY).matches;
const onOs = (f: () => void) => {
  const m = matchMedia(QUERY);
  m.addEventListener("change", f);
  return () => m.removeEventListener("change", f);
};
/** True when the scenes should hold still. */
export function useStill(): boolean {
  const { motion } = usePrefs();
  const os = useSyncExternalStore(onOs, osReduced, () => false);
  return motion === "off" || (motion === "auto" && os);
}
