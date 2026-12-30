import { type Ctx, type Rng, clamp, wind } from "./util";

export interface GrassRow {
  /** Ground line for this row. */
  y: (x: number) => number;
  height: number;
  /** Blade spacing in px. */
  gap: number;
  width: number;
  /** Each tone is [base, tip]. Blades are batched by tone, one fill per tone. */
  tones: [string, string][];
  from?: number;
  to?: number;
}

const STRIDE = 8; // x, y, h, w, lean, bend, vel, sway

/**
 * Grass you can put your hand through. Every blade is a damped spring pushed by
 * the wind and by the pointer; drawing is batched so a field is a few dozen fills.
 */
export class Grass {
  private rows: { row: GrassRow; tones: Float32Array[]; top: number; bottom: number }[] = [];
  private px = -9999;
  private py = -9999;
  private push = 0;
  private vx = 0;
  private moved = false;

  constructor(rows: GrassRow[], width: number, r: Rng) {
    for (const row of rows) {
      const buckets: number[][] = row.tones.map(() => []);
      const from = row.from ?? -30;
      const to = row.to ?? width + 30;
      let top = Infinity;
      let bottom = -Infinity;
      for (let x = from; x < to; x += row.gap * (0.55 + r() * 0.9)) {
        const y = row.y(x);
        const h = row.height * (0.5 + r() * 0.62) * (r() < 0.06 ? 1.25 : 1);
        top = Math.min(top, y - h * 0.85);
        bottom = Math.max(bottom, y);
        buckets[Math.floor(r() * buckets.length)].push(
          x, y, h, row.width * (0.6 + r() * 0.8), (r() - 0.5) * 0.55, 0, 0, 0.6 + r() * 0.8,
        );
      }
      this.rows.push({ row, tones: buckets.map((b) => new Float32Array(b)), top, bottom });
    }
  }

  pointer(p: { x: number; y: number } | null) {
    if (!p) {
      this.push = 0;
      return;
    }
    if (this.px > -9000) this.vx = clamp(this.vx * 0.6 + (p.x - this.px) * 0.05, -1, 1);
    this.px = p.x;
    this.py = p.y;
    this.push = 1;
  }

  /** A poke: everything nearby springs away. */
  impulse(x: number, y: number, power = 6) {
    for (const { tones } of this.rows)
      for (const b of tones)
        for (let i = 0; i < b.length; i += STRIDE) {
          const dx = b[i] - x;
          const dy = b[i + 1] - b[i + 2] * 0.5 - y;
          const d = Math.hypot(dx, dy * 0.6);
          if (d < 170) b[i + 6] += Math.sign(dx || 1) * power * (1 - d / 170);
        }
  }

  update(t: number, dt: number) {
    if (dt <= 0) {
      if (!this.moved) this.settle();
      return;
    }
    this.moved = true;
    const step = Math.min(dt, 0.033);
    this.vx *= 0.94;
    for (const { row, tones } of this.rows) {
      const reach = 70 + row.height * 0.45;
      for (const b of tones) {
        for (let i = 0; i < b.length; i += STRIDE) {
          const x = b[i];
          let target = b[i + 4] + wind(x, t) * 0.62 * b[i + 7];
          if (this.push) {
            const dx = x - this.px;
            if (dx < reach && dx > -reach) {
              const mid = b[i + 1] - b[i + 2] * 0.55;
              const dy = Math.abs(mid - this.py);
              const near = (1 - Math.abs(dx) / reach) * clamp(1.25 - dy / (b[i + 2] * 0.9));
              target += (dx < 0 ? -1 : 1) * near * 0.95 + this.vx * near * 0.7;
            }
          }
          b[i + 6] += ((target - b[i + 5]) * 46 - b[i + 6] * 7.5) * step;
          b[i + 5] = clamp(b[i + 5] + b[i + 6] * step, -1.45, 1.45);
        }
      }
    }
  }

  /** Settle blades at rest, for when motion is paused. */
  settle() {
    for (const { tones } of this.rows)
      for (const b of tones)
        for (let i = 0; i < b.length; i += STRIDE) b[i + 5] = b[i + 4] + 0.16 * b[i + 7];
  }

  get count() {
    return this.rows.length;
  }

  draw(c: Ctx, index: number, ink?: string) {
    const { row, tones, top, bottom } = this.rows[index];
    for (let k = 0; k < tones.length; k++) {
      const b = tones[k];
      const g = c.createLinearGradient(0, bottom, 0, top);
      g.addColorStop(0, row.tones[k][0]);
      g.addColorStop(1, row.tones[k][1]);
      c.fillStyle = g;
      c.beginPath();
      for (let i = 0; i < b.length; i += STRIDE) {
        const x = b[i];
        const y = b[i + 1];
        const h = b[i + 2];
        const w = b[i + 3] * 0.5;
        const a = b[i + 5];
        const tx = x + Math.sin(a) * h;
        const ty = y - Math.cos(a) * h;
        const cx = x + Math.sin(a * 0.3) * h * 0.55;
        const cy = y - h * 0.55;
        c.moveTo(x - w, y + 2);
        c.quadraticCurveTo(cx - w, cy, tx, ty);
        c.quadraticCurveTo(cx + w, cy, x + w, y + 2);
      }
      c.fill();
      if (ink) {
        c.strokeStyle = ink;
        c.lineWidth = 1.1;
        c.stroke();
      }
    }
  }
}
