import { type Ctx, TAU, clamp, disc, fade, glow, layer, lerp, rgb, rng, smooth, vgrad } from "./util.ts";

/** Where something is on its way over: `x` from 0 (rising) to 1 (setting), `up` from 1 (highest) to -1. */
export interface Orb { x: number; up: number }
/** What's overhead right now, by the visitor's own clock. */
export interface Sky {
  /** 0 in full daylight, 1 from sunset until sunrise. Colours the sky. */
  dusk: number;
  /** 0 until the sun is down, 1 once it's properly dark. */
  night: number;
  /** Golden light on the ground: dusk, until night takes over. */
  warm: number;
  sun: Orb;
  moon: Orb;
  /** 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter. */
  phase: number;
}

const DAY = 86_400_000;
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
const LUNATION = 29.530588853;
/** Nobody is asked where they are, so the sun keeps the same hours everywhere. Sunset is 12 hours on. */
const SUNRISE = 6.5;

export function moonPhase(now: Date) {
  const p = ((now.getTime() - NEW_MOON) / DAY / LUNATION) % 1;
  return p < 0 ? p + 1 : p;
}
export function skyAt(now: Date, hour = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600): Sky {
  const orb = (rise: number): Orb => {
    // Hours either side of its highest point, from -12 to 12.
    const off = ((((hour - rise - 6 + 12) % 24) + 24) % 24) - 12;
    return { x: 0.5 + off / 12, up: Math.cos((off / 12) * Math.PI) };
  };
  const sun = orb(SUNRISE);
  const dusk = smooth(0.42, 0.06, sun.up);
  const night = smooth(-0.04, -0.32, sun.up);
  // The moon takes the night shift every night, and never quite disappears.
  return { dusk, night, warm: dusk * (1 - night), sun, moon: orb(SUNRISE + 12), phase: clamp(moonPhase(now), 0.06, 0.94) };
}
/** `?hour=22` shows the world as it looks at ten at night. */
export function skyNow(): Sky {
  const asked = new URLSearchParams(location.search).get("hour");
  const hour = asked ? Number(asked) : NaN;
  return hour >= 0 && hour <= 24 ? skyAt(new Date(), hour) : skyAt(new Date());
}

/** One colour for the time of day, from its day, evening and night versions. */
export function hue(day: string, eve: string, dark: string, s: Pick<Sky, "dusk" | "night">) {
  const [a, b, d] = [rgb(day), rgb(eve), rgb(dark)];
  const f = (i: 0 | 1 | 2) => Math.round(lerp(lerp(a[i], b[i], s.dusk), d[i], s.night));
  return `rgb(${f(0)},${f(1)},${f(2)})`;
}
export const moonlight = (s: Sky) => (s.phase < 0.5 ? s.phase : 1 - s.phase) * 2;

/** The lit part of the moon, as an outline around 0,0. */
export function crescent(r: number, phase: number, steps = 14): [number, number][] {
  const side = phase < 0.5 ? 1 : -1;
  const inner = Math.cos(phase * TAU);
  const at = (i: number) => (i / steps - 0.5) * Math.PI;
  const out: [number, number][] = [];
  for (let i = 0; i <= steps; i++) out.push([side * r * Math.cos(at(i)), r * Math.sin(at(i))]);
  for (let i = steps - 1; i > 0; i--) out.push([side * inner * r * Math.cos(at(i)), r * Math.sin(at(i))]);
  return out;
}

const scatter = rng(1969);
/** x, y, size and twinkle of each star, across a unit square. */
export const STARS = Array.from({ length: 170 }, () => [scatter(), Math.pow(scatter(), 1.25), 0.6 + Math.pow(scatter(), 4) * 1.7, scatter() * 9] as const);

/*
 * Night falls in two steps. A scene paints everything but its sky onto a clear
 * canvas, `darken`s that, then slips the sky in `behind` it, still bright.
 */
export function darken(c: Ctx, w: number, h: number, amount: number, col = "#0e1a42") {
  if (amount <= 0) return;
  c.save();
  c.globalCompositeOperation = "source-atop";
  c.fillStyle = fade(col, amount);
  c.fillRect(-w, -h, w * 3, h * 3);
  c.restore();
}
/** Paints underneath what's already there, so nearest things come first. */
export function behind(c: Ctx, paint: () => void) {
  c.save();
  c.globalCompositeOperation = "destination-over";
  paint();
  c.restore();
}

export function stars(c: Ctx, w: number, h: number, t: number, alpha: number, u = 1) {
  if (alpha <= 0.01) return;
  // One now and then, on its way somewhere.
  const p = (t % 17) / 0.8;
  if (p < 1) {
    const k = Math.floor(t / 17) * 0.618;
    const x = (0.1 + (k % 1) * 0.6) * w + p * w * 0.2, y = (0.06 + ((k * 3) % 1) * 0.25) * h + p * h * 0.13;
    const g = c.createLinearGradient(x, y, x - w * 0.09, y - h * 0.06);
    g.addColorStop(0, fade("#ffffff", alpha * Math.sin(p * Math.PI)));
    g.addColorStop(1, fade("#ffffff", 0));
    c.strokeStyle = g;
    c.lineWidth = 2 * u;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x - w * 0.09, y - h * 0.06); c.stroke();
  }
  for (const [x, y, size, k] of STARS) {
    c.fillStyle = fade(k > 7 ? "#ffe9c4" : "#f2f6ff", alpha * (0.8 + 0.2 * Math.sin(t * 1.7 + k * 7)) * (1 - y * 0.45));
    disc(c, x * w, y * h, size * 1.35 * u);
  }
}

let painted: { cv: HTMLCanvasElement; r: number; phase: number } | null = null;
/** A painted moon, with its seas, in tonight's phase. */
function moonface(r: number, phase: number) {
  const px = Math.ceil(r * 2);
  if (painted && painted.r === px && Math.abs(painted.phase - phase) < 0.004) return painted.cv;
  const { cv, c } = layer(px * 2 + 4, px * 2 + 4);
  c.translate(px + 2, px + 2);
  c.fillStyle = "#2a3a6c";
  disc(c, 0, 0, px);
  c.beginPath();
  for (const p of crescent(px, phase, 40)) c.lineTo(...p);
  c.closePath();
  c.fillStyle = "#fffbe8";
  c.fill();
  c.clip();
  c.fillStyle = fade("#c9cbb8", 0.6);
  for (const [x, y, s] of [[-0.35, -0.3, 0.26], [0.1, -0.45, 0.17], [0.35, -0.08, 0.24], [-0.1, 0.22, 0.2], [-0.52, 0.2, 0.13], [0.3, 0.48, 0.15]]) disc(c, x * px, y * px, s * px, s * px * 0.85, 0.4);
  painted = { cv, r: px, phase };
  return cv;
}

export interface Heavens {
  w: number;
  /** Where the ground starts. */
  hz: number;
  /** Radius of the sun and moon. */
  r: number;
  /** How far across they travel, as fractions of the width. */
  from: number;
  to: number;
  /** Their height at the horizon and at the top, as fractions of `hz` from the top of the screen. */
  low: number;
  high: number;
  /** Top, middle and bottom of the sky, each by day, evening and night. Empty if the caller paints its own. */
  tones: [string, string, string][];
}
export const place = (o: Orb, q: Pick<Heavens, "w" | "hz" | "from" | "to" | "low" | "high">) => ({ x: q.w * lerp(q.from, q.to, o.x), y: q.hz * lerp(q.low, q.high, o.up) });

/** Sun, moon, stars and sky for the painted worlds. Call it inside `behind`. */
export function heavens(c: Ctx, s: Sky, t: number, q: Heavens) {
  if (s.moon.up > -0.25 && s.night > 0) {
    const { x, y } = place(s.moon, q);
    const r = q.r * 1.25;
    c.globalAlpha = s.night;
    c.drawImage(moonface(r, s.phase), x - r, y - r, r * 2, r * 2);
    c.globalAlpha = 1;
    glow(c, x, y, q.hz * 0.62, "#b9cdff", s.night * (0.2 + moonlight(s) * 0.4));
  }
  if (s.sun.up > -0.3) {
    const { x, y } = place(s.sun, q);
    c.fillStyle = hue("#fffdf0", "#fff0c4", "#ffc08a", s);
    disc(c, x, y, q.r * (1 + s.dusk * 0.25));
    glow(c, x, y, q.hz * 0.75, s.dusk > 0.5 ? "#ffe0a0" : "#fff6cf", 0.55 + s.warm * 0.3);
  }
  stars(c, q.w, q.hz * 1.05, t, s.night, clamp(q.hz / 460, 0.8, 1.6));
  if (!q.tones.length) return;
  c.fillStyle = vgrad(c, 0, q.hz, q.tones.map(([a, b, d], i) => [i / (q.tones.length - 1), hue(a, b, d, s)]));
  c.fillRect(-40, -40, q.w + 80, q.hz * 2.4);
}

/** Fireflies: they come out when the butterflies go in. */
export function fireflies(c: Ctx, w: number, y0: number, y1: number, t: number, night: number, u = 1) {
  if (night < 0.05) return;
  for (let i = 0; i < 22; i++) {
    const on = Math.sin(t * 1.3 + i * 2.4) * night;
    if (on < 0.1) continue;
    const x = ((i * 0.618) % 1) * w + Math.sin(t * 0.37 + i) * 46, y = lerp(y0, y1, (i * 0.382) % 1) + Math.sin(t * 0.61 + i * 2) * 22;
    glow(c, x, y, 17 * u, "#e9ff8a", on * 0.6);
    c.fillStyle = fade("#fbffd0", on);
    disc(c, x, y, 2 * u);
  }
}
