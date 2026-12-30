export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export type Rng = () => number;

/** Seeded so a world is always composed the same way. */
export function rng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const between = (r: Rng, a: number, b: number) => a + r() * (b - a);
export const pick = <T>(r: Rng, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];

const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};
/** Smooth 1D noise, 0..1. */
export function noise(x: number) {
  const i = Math.floor(x);
  const f = x - i;
  return lerp(hash(i), hash(i + 1), f * f * (3 - 2 * f));
}

/** Wind strength at a horizontal position: long gusts that travel across the scene. */
export function wind(x: number, t: number) {
  const gust = noise(x * 0.0022 - t * 0.42);
  const flutter = noise(x * 0.011 - t * 1.3 + 40);
  return 0.1 + gust * gust * 0.75 + (flutter - 0.5) * 0.22;
}

type RGB = [number, number, number];
const cache = new Map<string, RGB>();
export function rgb(hex: string): RGB {
  let c = cache.get(hex);
  if (!c) {
    const n = parseInt(hex.slice(1), 16);
    c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    cache.set(hex, c);
  }
  return c;
}
export function mix(a: string, b: string, t: number, alpha = 1) {
  const p = rgb(a);
  const q = rgb(b);
  const f = (i: 0 | 1 | 2) => Math.round(lerp(p[i], q[i], t));
  return `rgba(${f(0)},${f(1)},${f(2)},${alpha})`;
}
export const fade = (hex: string, alpha: number) => mix(hex, hex, 0, alpha);

export type Ctx = CanvasRenderingContext2D;

export function layer(w: number, h: number, dpr = 1): { cv: HTMLCanvasElement; c: Ctx } {
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.ceil(w * dpr));
  cv.height = Math.max(1, Math.ceil(h * dpr));
  const c = cv.getContext("2d")!;
  c.scale(dpr, dpr);
  return { cv, c };
}

export function vgrad(c: Ctx, y0: number, y1: number, stops: [number, string][]) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  for (const [o, col] of stops) g.addColorStop(o, col);
  return g;
}

export function glow(c: Ctx, x: number, y: number, r: number, hex: string, alpha: number) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, fade(hex, alpha));
  g.addColorStop(0.4, fade(hex, alpha * 0.4));
  g.addColorStop(1, fade(hex, 0));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

export function disc(c: Ctx, x: number, y: number, rx: number, ry = rx, rot = 0) {
  c.beginPath();
  c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU);
  c.fill();
}

/** Expanding rings on water. */
export class Ripples {
  private list: { x: number; y: number; age: number; size: number }[] = [];
  add(x: number, y: number, size = 1) {
    if (this.list.length < 14) this.list.push({ x, y, age: 0, size });
  }
  draw(c: Ctx, dt: number, color: string, squash = 0.32) {
    this.list = this.list.filter((r) => (r.age += dt) < 2.4);
    for (const r of this.list) {
      for (let k = 0; k < 3; k++) {
        const a = r.age - k * 0.28;
        if (a <= 0 || a > 1.8) continue;
        const rad = a * 34 * r.size;
        c.strokeStyle = fade(color, (1 - a / 1.8) * 0.75);
        c.lineWidth = 1.6;
        c.beginPath();
        c.ellipse(r.x, r.y, rad, rad * squash, 0, 0, TAU);
        c.stroke();
      }
    }
  }
}

/** A copy of a layer multiplied by a colour, leaving its transparent pixels alone. */
export function tinted(src: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const { cv, c } = layer(src.width, src.height);
  c.drawImage(src, 0, 0);
  c.globalCompositeOperation = "multiply";
  c.fillStyle = color;
  c.fillRect(0, 0, cv.width, cv.height);
  c.globalCompositeOperation = "destination-in";
  c.drawImage(src, 0, 0);
  return cv;
}
