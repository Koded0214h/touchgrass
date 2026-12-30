import { type Ctx, type Rng, TAU, between, clamp, disc, fade, layer, lerp, mix, smooth } from "./util";

/**
 * A cumulus built back to front from soft billows. Each is bright on top and
 * falls into shade below, so the one in front always reads against the one behind.
 */
export function cumulus(
  r: Rng, w: number, h: number, dpr: number,
  col: { light: string; mid: string; shade: string },
  flatBase = true,
) {
  const pad = h * 0.25;
  const { cv, c } = layer(w + pad * 2, h + pad * 2, dpr);
  c.translate(pad, pad);
  const peaks = Array.from({ length: 3 }, (_, i) => [between(r, 0.12, 0.3) + i * 0.27, between(r, 0.45, 1), between(r, 0.13, 0.22)]);
  peaks[1][1] = 1;
  const crown = (u: number) => {
    let v = 0.16;
    for (const [at, tall, wide] of peaks) v = Math.max(v, tall * Math.exp(-Math.pow((u - at) / wide, 2)));
    return v * smooth(0, 0.1, u) * smooth(1, 0.9, u);
  };
  const puffs: { x: number; y: number; r: number; up: number }[] = [];
  const n = Math.round(clamp(70 + w / 6, 90, 230));
  for (let i = 0; i < n; i++) {
    const u = 0.04 + r() * 0.92;
    const top = crown(u);
    const v = top * (r() < 0.45 ? between(r, 0.82, 1) : r());
    const edge = v / (top + 0.01);
    puffs.push({ x: u * w, y: h - v * h * 0.86 - h * 0.06, r: h * lerp(0.17, 0.065, edge * edge) * between(r, 0.7, 1.3), up: v });
  }
  puffs.sort((p, q) => p.y - q.y);
  for (const p of puffs) {
    const g = c.createLinearGradient(p.x - p.r * 0.35, p.y - p.r, p.x + p.r * 0.35, p.y + p.r);
    const top = mix(col.mid, col.light, clamp(0.35 + p.up));
    const low = mix(col.shade, col.mid, clamp(p.up * 0.75));
    g.addColorStop(0, top);
    g.addColorStop(0.35, top);
    g.addColorStop(1, low);
    c.fillStyle = g;
    // A lumpy outline rather than a circle.
    const k = r() * TAU;
    c.beginPath();
    for (let a = 0; a <= 24; a++) {
      const th = (a / 24) * TAU;
      const rr = p.r * (1 + 0.07 * Math.sin(th * 3 + k) + 0.05 * Math.sin(th * 5 + k * 2));
      c.lineTo(p.x + Math.cos(th) * rr * 1.12, p.y + Math.sin(th) * rr * 0.92);
    }
    c.fill();
  }
  // Large soft shadow across the whole mass, away from the sun.
  c.globalCompositeOperation = "source-atop";
  const s = c.createLinearGradient(w * 0.35, h * 0.1, w * 0.62, h);
  s.addColorStop(0, fade(col.shade, 0));
  s.addColorStop(1, fade(col.shade, 0.5));
  c.fillStyle = s;
  c.fillRect(-pad, -pad, w + pad * 2, h + pad * 2);
  if (flatBase) {
    c.globalCompositeOperation = "destination-out";
    const g = c.createLinearGradient(0, h * 0.8, 0, h * 1.08);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,1)");
    c.fillStyle = g;
    c.fillRect(-pad, h * 0.8, w + pad * 2, h);
  }
  return { cv, w: w + pad * 2, h: h + pad * 2 };
}

/** A clump of leaves built from brush dabs, darkest first, lit from the upper left. */
export function clump(r: Rng, rad: number, dpr: number, tones: string[], dab = 1) {
  const size = rad * 2.7;
  const { cv, c } = layer(size, size, dpr);
  c.translate(size / 2, size / 2);
  c.fillStyle = tones[0];
  for (let i = 0; i < 9; i++) {
    const a = r() * TAU;
    disc(c, Math.cos(a) * rad * 0.42, Math.sin(a) * rad * 0.36, rad * between(r, 0.4, 0.6));
  }
  const n = Math.round(clamp(rad * 7, 90, 620));
  for (let i = 0; i < n; i++) {
    const p = i / n;
    const a = r() * TAU;
    const d = Math.sqrt(r()) * rad * 1.06;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d * 0.88;
    const lit = clamp(0.5 - (x * 0.3 + y * 0.75) / rad + (r() - 0.5) * 0.5);
    const tone = Math.min(tones.length - 1, Math.floor(lit * p * 1.35 * tones.length));
    c.fillStyle = tones[tone];
    const s = clamp(rad * 0.075, 1.4, 6.5) * between(r, 0.6, 1.3) * dab;
    disc(c, x, y, s * 1.7, s * 0.8, r() * TAU);
  }
  return { cv, size };
}

/** A distant tree line painted along a ridge. */
export function treeline(c: Ctx, r: Rng, w: number, y: (x: number) => number, size: number, tones: string[], density = 1, dpr = 1) {
  const kinds = Array.from({ length: 7 }, () => clump(r, size, dpr, tones, 1.1));
  for (let x = -size; x < w + size; x += (size * 0.6) / density) {
    const k = kinds[Math.floor(r() * kinds.length)];
    const s = between(r, 0.6, 1.25);
    c.drawImage(k.cv, x - (k.size * s) / 2, y(x) - k.size * s * 0.55, k.size * s, k.size * s);
  }
}

/** Short brush strokes that follow a slope, so fields read as painted, not filled. */
export function strokes(c: Ctx, r: Rng, n: number, at: () => [number, number], len: number, colors: string[], alpha = 0.5) {
  c.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const [x, y] = at();
    c.strokeStyle = fade(colors[Math.floor(r() * colors.length)], alpha * between(r, 0.4, 1));
    c.lineWidth = between(r, 0.8, 2.4);
    const l = len * between(r, 0.4, 1.3);
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + l * 0.2, y - l * 0.6, x + l * between(r, 0.1, 0.6), y - l);
    c.stroke();
  }
}

/** A small bird seen from far away: two wing strokes. */
export function bird(c: Ctx, x: number, y: number, s: number, flap: number) {
  c.beginPath();
  c.moveTo(x - s, y - flap * s * 0.6);
  c.quadraticCurveTo(x - s * 0.4, y - s * 0.25 - flap * s * 0.2, x, y);
  c.quadraticCurveTo(x + s * 0.4, y - s * 0.25 - flap * s * 0.2, x + s, y - flap * s * 0.6);
  c.stroke();
}

export class Butterfly {
  x: number;
  y: number;
  private tx: number;
  private ty: number;
  private scare = 0;
  constructor(private r: Rng, private box: () => [number, number, number, number], readonly color: string, readonly size: number) {
    const [x0, y0, x1, y1] = box();
    this.x = this.tx = between(r, x0, x1);
    this.y = this.ty = between(r, y0, y1);
  }
  flee(px: number, py: number) {
    if (this.scare > 0) return false;
    this.scare = 1.8;
    const a = Math.atan2(this.y - py, this.x - px) - 0.4;
    this.tx = this.x + Math.cos(a) * 260;
    this.ty = this.y - Math.abs(Math.sin(a)) * 180 - 60;
    return true;
  }
  update(t: number, dt: number) {
    this.scare -= dt;
    const [x0, y0, x1, y1] = this.box();
    if (this.scare <= 0 && Math.hypot(this.tx - this.x, this.ty - this.y) < 24) {
      this.tx = clamp(this.x + between(this.r, -220, 220), x0, x1);
      this.ty = clamp(this.y + between(this.r, -110, 110), y0, y1);
    }
    const sp = (this.scare > 0 ? 2.6 : 0.55) * dt;
    this.x += (this.tx - this.x) * sp + Math.sin(t * 5 + this.size) * 16 * dt;
    this.y += (this.ty - this.y) * sp + Math.cos(t * 7.3 + this.size) * 34 * dt;
  }
  draw(c: Ctx, t: number, wing = "#ffffff") {
    const f = Math.abs(Math.sin(t * (this.scare > 0 ? 24 : 11) + this.size * 3)) * 0.85 + 0.15;
    const s = this.size;
    c.save();
    c.translate(this.x, this.y);
    c.rotate(0.3);
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side * f, 1);
      c.fillStyle = this.color;
      disc(c, s * 0.62, -s * 0.42, s * 0.62, s * 0.5, -0.6);
      disc(c, s * 0.46, s * 0.36, s * 0.42, s * 0.38, 0.5);
      c.fillStyle = fade(wing, 0.7);
      disc(c, s * 0.7, -s * 0.46, s * 0.22, s * 0.16, -0.6);
      c.restore();
    }
    c.fillStyle = "#3a3326";
    disc(c, 0, 0, s * 0.1, s * 0.5);
    c.restore();
  }
}
