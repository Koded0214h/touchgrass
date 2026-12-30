import { type Ctx, clamp } from "@/scenes/util";

/** Poses are a handful of points, in units, facing right, measured up from between the feet. */
export type P = [number, number];
export interface Pose {
  /** Lean of the body, forwards is positive. */
  lean: number;
  crouch: number;
  nod: number;
  hf: P;
  hb: P;
  ff: P;
  fb: P;
  /** Claw opening, or how tightly a fist is held. */
  open: number;
  /** Angle of a two-handed weapon. */
  wa: number;
}
export type Look = "set" | "ouch" | "out" | "glee" | "sorry" | "dizzy" | "strain";

export const LINE = "#1d1a26";
/** Fills and strokes with one heavy outline, all going white for a beat when hit. */
export class Ink {
  private c: Ctx;
  private white: boolean;
  constructor(c: Ctx, white: boolean) {
    this.c = c;
    this.white = white;
    c.lineCap = c.lineJoin = "round";
  }
  fill(col: string, path: () => void, lw = 6) {
    const c = this.c;
    c.beginPath();
    path();
    c.fillStyle = this.white ? "#ffffff" : col;
    c.fill();
    if (lw) {
      c.strokeStyle = LINE;
      c.lineWidth = lw;
      c.stroke();
    }
  }
  /** Shading that stays inside what was drawn, so it needs no outline. */
  tone(col: string, path: () => void) {
    if (this.white) return;
    this.c.beginPath();
    path();
    this.c.fillStyle = col;
    this.c.fill();
  }
  tube(col: string, pts: P[], w: number) {
    const c = this.c;
    c.beginPath();
    c.moveTo(...pts[0]);
    for (const q of pts.slice(1)) c.lineTo(...q);
    c.strokeStyle = LINE;
    c.lineWidth = w + 11;
    c.stroke();
    c.strokeStyle = this.white ? "#ffffff" : col;
    c.lineWidth = w;
    c.stroke();
  }
  line(col: string, w: number, path: () => void) {
    const c = this.c;
    c.beginPath();
    path();
    c.strokeStyle = this.white ? LINE : col;
    c.lineWidth = w;
    c.stroke();
  }
}

/** Where the elbow or knee goes. `side` picks which way it bends. */
export function bend(a: P, b: P, l1: number, l2: number, side: number): P {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const d = clamp(Math.hypot(dx, dy), 1, l1 + l2 - 0.1);
  const a0 = Math.atan2(dy, dx);
  const k = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  return [a[0] + Math.cos(a0 + k * side) * l1, a[1] + Math.sin(a0 + k * side) * l1];
}
/** Turns a point about the hips. */
export const about = (x: number, y: number, hip: number, lean: number): P => {
  const s = Math.sin(lean), k = Math.cos(lean);
  return [x * k + (y - hip) * s, hip + (y - hip) * k - x * s];
};

export function eyeX(c: Ctx, x: number, y: number, s: number) {
  c.moveTo(x - s, y - s);
  c.lineTo(x + s, y + s);
  c.moveTo(x + s, y - s);
  c.lineTo(x - s, y + s);
}

export function bandage(c: Ctx, ink: Ink, x: number, y: number, a: number) {
  c.save();
  c.translate(x, y);
  for (const k of [a, a + Math.PI / 2]) {
    c.save();
    c.rotate(k);
    ink.fill("#ffe3bd", () => c.roundRect(-15, -5, 30, 10, 4), 3);
    c.restore();
  }
  c.restore();
}
