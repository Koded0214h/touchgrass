import { Grass } from "./grass";
import { Butterfly, bird, cumulus, treeline } from "./paint";
import type { SceneFactory, Spot } from "./types";
import { type Ctx, TAU, between, clamp, disc, fade, glow, layer, lerp, mix, noise, rng, vgrad, wind } from "./util";

interface Puff { x: number; h: number; blown: number; lean: number }
interface Seed { x: number; y: number; vx: number; vy: number; life: number; rot: number }

/** The landing page: lying on your stomach in long grass, looking up at the sky. */
export const createMeadow: SceneFactory = (env) => {
  const back = env.canvas.getContext("2d")!;
  const front = env.front!.getContext("2d")!;
  let w = 0, h = 0, dpr = 1;
  let grass: Grass;
  let hills: HTMLCanvasElement;
  let sky: HTMLCanvasElement;
  const HILLS = 0.5; // hills are painted from here down
  let clouds: { cv: HTMLCanvasElement; w: number; h: number; x: number; y: number; v: number }[] = [];
  let puffs: Puff[] = [];
  let seeds: Seed[] = [];
  let flies: Butterfly[] = [];
  let bug = { x: 0, dir: 1, p: 0, away: 0 };
  let mouse: { x: number; y: number } | null = null;
  const r = rng(7);

  const base = () => h * 0.8;
  const puffHead = (p: Puff, t: number) => {
    const sway = p.lean + wind(p.x, t) * 0.16;
    return { x: p.x + Math.sin(sway) * p.h, y: base() + h * 0.06 - Math.cos(sway) * p.h, sway };
  };

  function resize(nw: number, nh: number, nd: number) {
    w = nw; h = nh; dpr = nd;
    const s = rng(21);
    const tall = clamp(h * 0.25, 120, 270);
    const g = clamp(w / 330, 2.7, 5);
    grass = new Grass(
      [
        { y: (x) => h * 0.73 + Math.sin(x * 0.006) * 8, height: tall * 0.5, gap: g, width: 5, tones: [["#5f9a45", "#a9cf70"], ["#6ba54b", "#bcdc83"], ["#558f42", "#94c163"]] },
        { y: (x) => h * 0.79 + Math.sin(x * 0.004 + 2) * 10, height: tall * 0.72, gap: g * 1.1, width: 7, tones: [["#2f6b3a", "#86b957"], ["#397843", "#9dc964"], ["#2a6136", "#6fa84c"]] },
        { y: (x) => h * 0.88 + Math.sin(x * 0.005 + 1) * 10, height: tall * 0.86, gap: g * 1.7, width: 9, tones: [["#1b4a30", "#5d9a45"], ["#1f5335", "#74ac4f"], ["#17402b", "#4a873f"]] },
        { y: () => h * 1.02, height: tall * 0.8, gap: g * 3, width: 12, tones: [["#123527", "#2f6b3a"], ["#0f2e22", "#3b7a40"]] },
      ],
      w, s,
    );

    // Sky and sun never change, so they're one picture.
    const sl = layer(w, h * 0.8, dpr);
    sl.c.fillStyle = vgrad(sl.c, 0, h * 0.72, [[0, "#9fd3cf"], [0.45, "#c9e9d3"], [0.8, "#eef6cf"], [1, "#fbf1b8"]]);
    sl.c.fillRect(0, 0, w, h);
    const sx = w * (w < 700 ? 0.78 : 0.82), sy = h * 0.3, sr = clamp(h * 0.075, 38, 90);
    glow(sl.c, sx, sy, sr * 6, "#fff3b0", 0.8);
    sl.c.fillStyle = "#fffbe2";
    disc(sl.c, sx, sy, sr);
    sky = sl.cv;

    const l = layer(w, h * (0.8 - HILLS), dpr);
    const c = l.c;
    c.translate(0, -h * HILLS);
    const ridge = (y: number, a: number, f: number, o: number) => (x: number) => h * y + (noise(x * f + o) - 0.5) * h * a;
    const hill = (fn: (x: number) => number, a: string, b: string) => {
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w + 8; x += 8) c.lineTo(x, fn(x));
      c.lineTo(w, h);
      c.fillStyle = vgrad(c, h * 0.52, h * 0.78, [[0, a], [1, b]]);
      c.fill();
    };
    const k = 900 / Math.max(w, 700);
    const far = ridge(0.62, 0.1, 0.0032 * k, 3);
    hill(far, "#b9ddc4", "#cde8c4");
    const mid = ridge(0.655, 0.1, 0.0042 * k, 11);
    treeline(c, s, w, mid, h * 0.018, ["#7fb58c", "#8fc295", "#a5cf9f", "#b8dcab"], 1.5, dpr);
    hill(mid, "#a5d09b", "#b8db9b");
    const near = ridge(0.69, 0.07, 0.005 * k, 27);
    treeline(c, s, w, (x) => near(x) + 4, h * 0.026, ["#4f8f5b", "#62a163", "#7ab46d", "#98c87b"], 0.75, dpr);
    hill(near, "#86bd68", "#6ea653");
    hills = l.cv;

    const cc = { light: "#ffffff", mid: "#f4fbf2", shade: "#c6dfd8" };
    const unit = clamp(w * 0.32, 200, 460);
    clouds = [
      [0.62, 0.3, 1.25, 3.2], [0.08, 0.42, 0.8, 5], [0.9, 0.12, 0.7, 6.5], [0.38, 0.05, 0.55, 4.2],
    ].map(([x, y, size, v]) => ({ ...cumulus(s, unit * size, unit * size * 0.36, dpr, cc), x: x * w, y: y * h, v }));

    // Clear of the headline: to its right on wide screens, below it on narrow ones.
    const small = w < 700;
    const n = small ? 4 : 5;
    puffs = Array.from({ length: n }, (_, i) => ({
      x: lerp(w * (small ? 0.08 : 0.8), w * 0.98, (i + s() * 0.5) / n), h: tall * (small ? between(s, 0.72, 0.9) : between(s, 1, 1.75)), blown: 0, lean: between(s, -0.12, 0.12),
    }));
    flies = ["#f6c945", "#ffffff", "#f3a7a0"].slice(0, w < 700 ? 2 : 3).map(
      (col, i) => new Butterfly(r, () => [w * 0.35, h * 0.44, w * 0.98, h * 0.66], col, 9 + i * 2),
    );
    bug = { x: w * 0.7, dir: 1, p: 0, away: 0 };
  }

  function blow(p: Puff, t: number) {
    if (p.blown > 0) return false;
    const head = puffHead(p, t);
    p.blown = 9;
    for (let i = 0; i < 34; i++) {
      const a = r() * TAU;
      seeds.push({ x: head.x + Math.cos(a) * 12, y: head.y + Math.sin(a) * 12, vx: 30 + r() * 70, vy: -20 - r() * 50, life: 7 + r() * 4, rot: a });
    }
    return true;
  }

  function puff(c: Ctx, p: Puff, t: number) {
    const { x, y, sway } = puffHead(p, t);
    c.strokeStyle = "#7fa85a";
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(p.x, base() + h * 0.06);
    c.quadraticCurveTo(p.x + Math.sin(sway * 0.3) * p.h * 0.5, base() - p.h * 0.45, x, y);
    c.stroke();
    const full = p.blown > 0 ? clamp(1 - p.blown / 4) : 1;
    const R = clamp(h * 0.024, 15, 24);
    if (full > 0) {
      c.fillStyle = fade("#ffffff", 0.28 * full);
      disc(c, x, y, R * full);
      c.lineWidth = 0.9;
      for (let i = 0; i < 30; i++) {
        const a = (i / 30) * TAU + sway;
        const q = R * full * (0.78 + (i % 3) * 0.13);
        const ex = x + Math.cos(a) * q, ey = y + Math.sin(a) * q;
        c.strokeStyle = fade("#f4faee", 0.75);
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(ex, ey);
        c.stroke();
        c.fillStyle = fade("#ffffff", 0.95);
        disc(c, ex, ey, 1.9);
      }
    }
    c.fillStyle = "#8a7a48";
    disc(c, x, y, 3.6);
  }

  function frame(t: number, dt: number) {
    if (!grass) return;
    const c = back;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.drawImage(sky, 0, 0, w, h * 0.8);
    const drift = mouse ? (mouse.x / w - 0.5) : 0;
    for (const cl of clouds) {
      cl.x += cl.v * dt;
      if (cl.x > w + 40) cl.x = -cl.w - 40;
      c.drawImage(cl.cv, cl.x - drift * cl.v * 2, cl.y, cl.w, cl.h);
    }
    c.strokeStyle = "#5d8f86";
    c.lineWidth = 2;
    c.lineCap = "round";
    for (let i = 0; i < 5; i++) {
      const x = ((t * 26 + i * 34 + (i % 2) * 18) % (w + 500)) - 160;
      bird(c, x, h * 0.2 + Math.abs(i - 2) * 13 + Math.sin(t * 0.7 + i) * 6, 8, Math.sin(t * 7 + i * 1.3));
    }
    c.drawImage(hills, 0, h * HILLS, w, h * (0.8 - HILLS));

    grass.update(t, dt);
    const f = front;
    // The front canvas only covers the lower part of the page.
    const top = h - env.front!.height / dpr;
    f.setTransform(dpr, 0, 0, dpr, 0, -top * dpr);
    f.clearRect(0, top, w, h - top);
    grass.draw(f, 0);
    f.fillStyle = vgrad(f, h * 0.72, h * 0.8, [[0, "#5f9a45"], [1, "#2f6b3a"]]);
    f.beginPath();
    f.moveTo(0, h);
    for (let x = 0; x <= w + 12; x += 12) f.lineTo(x, h * 0.725 + Math.sin(x * 0.006) * 8);
    f.lineTo(w, h);
    f.fill();
    for (const p of puffs) {
      p.blown = Math.max(0, p.blown - dt);
      puff(f, p, t);
    }
    grass.draw(f, 1);
    f.fillStyle = vgrad(f, h * 0.79, h * 0.9, [[0, fade("#2b6337", 0)], [0.25, "#2b6337"], [1, "#1a472e"]]);
    f.fillRect(0, h * 0.79, w, h);
    grass.draw(f, 2);
    f.fillStyle = vgrad(f, h * 0.87, h, [[0, fade("#143a29", 0)], [0.35, "#143a29"], [1, "#0f2e22"]]);
    f.fillRect(0, h * 0.87, w, h);
    grass.draw(f, 3);

    // A ladybird patrolling the grass tops.
    bug.away = Math.max(0, bug.away - dt);
    bug.p += dt * 14;
    bug.x += bug.dir * 9 * dt * (Math.sin(t * 0.6) > -0.4 ? 1 : 0);
    if (bug.x > w * 0.94) bug.dir = -1;
    if (bug.x < w * 0.5) bug.dir = 1;
    const lift = bug.away > 0 ? Math.sin((1 - bug.away / 3) * Math.PI) * h * 0.22 : 0;
    const by = h * 0.71 + Math.sin(bug.x * 0.05) * 5 - lift;
    f.save();
    f.translate(bug.x, by);
    f.scale(bug.dir * 1.25, 1.25);
    f.fillStyle = "#20261f";
    disc(f, 7, 0, 4, 3.6);
    f.fillStyle = "#d8452f";
    if (lift > 1) {
      disc(f, -2, -4, 8, 3.5, 0.6);
      disc(f, 1, -5, 8, 3.5, -0.7);
    }
    f.beginPath();
    f.ellipse(0, 1, 8, 7, 0, Math.PI, TAU);
    f.fill();
    f.fillStyle = "#20261f";
    for (const [dx, dy] of [[-3.5, -2], [0.5, -4], [3.5, -1.2]]) disc(f, dx, dy, 1.3);
    f.restore();

    seeds = seeds.filter((s) => (s.life -= dt) > 0);
    for (const s of seeds) {
      s.vx += (40 + wind(s.x, t) * 70 - s.vx) * dt;
      s.vy += (-14 + Math.sin(t * 2 + s.rot) * 16 - s.vy) * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const a = clamp(s.life) * clamp((s.y - top) / 60);
      f.strokeStyle = fade("#ffffff", 0.9 * a);
      f.lineWidth = 1;
      f.beginPath();
      for (const q of [-0.7, 0, 0.7]) {
        f.moveTo(s.x, s.y + 6);
        f.lineTo(s.x + Math.sin(q) * 6, s.y - Math.cos(q) * 3);
      }
      f.stroke();
      f.fillStyle = mix("#8a7a48", "#8a7a48", 0, a);
      disc(f, s.x, s.y + 7, 1.2, 2);
    }
    for (const b of flies) {
      b.update(t, dt);
      b.draw(f, t);
    }
    last = t;
  }
  let last = 0;

  return {
    resize,
    frame,
    pointer(p) {
      mouse = p;
      grass?.pointer(p);
      if (p) for (const b of flies) if (Math.hypot(b.x - p.x, b.y - p.y) < 46) b.flee(p.x, p.y);
    },
    spots(): Spot[] {
      return [
        ...puffs.map((p, i) => ({ id: `puff-${i}`, label: "Blow a dandelion", ...puffHead(p, last), r: 34 })),
        { id: "ladybird", label: "Say hi to the ladybird", x: bug.x, y: h * 0.71, r: 28 },
      ];
    },
    poke(id, x, y) {
      if (id.startsWith("puff")) {
        if (blow(puffs[+id.slice(5)], last)) env.discover("puff", x, y);
      } else {
        bug.away = 3;
        env.discover(id, x, y);
      }
    },
    tap: (x, y) => grass.impulse(x, y, 7),
    dispose() {},
  };
};
