/**
 * Break timer state. Everything is derived from wall-clock timestamps, so a
 * throttled tab, a sleeping laptop or a refresh can't make it drift.
 */
export type Timer =
  | { status: "idle" }
  | { status: "running"; duration: number; endsAt: number }
  | { status: "paused"; duration: number; left: number }
  | { status: "done"; duration: number; endedAt: number };

export const DURATIONS = [5, 10, 15, 30] as const;
export type Minutes = (typeof DURATIONS)[number];

const MINUTE = 60_000;
/** A finished break nobody came back to is quietly forgotten after this long. */
const STALE = 60 * MINUTE;

export const idle: Timer = { status: "idle" };

export const start = (minutes: number, now: number): Timer => ({
  status: "running",
  duration: minutes * MINUTE,
  endsAt: now + minutes * MINUTE,
});

export const pause = (t: Timer, now: number): Timer =>
  t.status === "running" && t.endsAt > now ? { status: "paused", duration: t.duration, left: t.endsAt - now } : t;

export const resume = (t: Timer, now: number): Timer =>
  t.status === "paused" ? { status: "running", duration: t.duration, endsAt: now + t.left } : t;

/** Move a running timer to done once its end has passed; drop stale results. */
export function settle(t: Timer, now: number): Timer {
  const s: Timer = t.status === "running" && t.endsAt <= now ? { status: "done", duration: t.duration, endedAt: t.endsAt } : t;
  return s.status === "done" && now - s.endedAt > STALE ? idle : s;
}

export function remaining(t: Timer, now: number): number {
  if (t.status === "running") return Math.min(t.duration, Math.max(0, t.endsAt - now));
  return t.status === "paused" ? t.left : 0;
}

/** 0 at the start of a break, 1 at the end. */
export function progress(t: Timer, now: number): number {
  if (t.status === "idle") return 0;
  return t.status === "done" ? 1 : 1 - remaining(t, now) / t.duration;
}

export function clock(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/** Read persisted state defensively: storage can hold anything. */
export function parse(raw: string | null): Timer {
  try {
    const t = JSON.parse(raw ?? "null");
    const ok = (...xs: unknown[]) => xs.every((x) => typeof x === "number" && Number.isFinite(x) && x > 0);
    if (t?.status === "running" && ok(t.duration, t.endsAt)) return { status: "running", duration: t.duration, endsAt: t.endsAt };
    if (t?.status === "paused" && ok(t.duration, t.left) && t.left <= t.duration) return { status: "paused", duration: t.duration, left: t.left };
    if (t?.status === "done" && ok(t.duration, t.endedAt)) return { status: "done", duration: t.duration, endedAt: t.endedAt };
  } catch {}
  return idle;
}
