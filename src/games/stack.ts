import { type Sky, behind, darken, hue, moonPhase, place } from "@/scenes/sky";
import { type P, INK, Pen, STORY_SKY, cloudCel, fox, moonFace, mushroom, sunFace } from "@/scenes/storybook";
import { type Ctx, TAU, between, clamp, disc, fade, layer, mix, pick, rng } from "@/scenes/util";
import type { GameFactory } from "./types";

const PAINT = ["#cf6a55", "#e0a63e", "#7fae78", "#7f9f9b", "#b596b8", "#e39a94"];
/** Sky by floor: meadow, sunset, dusk, space. */
const SKY: [number, string, string][] = [[0, "#b9dccb", "#f7efbd"], [14, "#8fc4c9", "#fbd9a5"], [26, "#5b5f8f", "#ef9f7f"], [40, "#1c2348", "#4a3f73"], [70, "#0b0f26", "#1c2348"]];
const QUIPS: Record<number, string> = {
  5: "Looks stable. Ship it.", 10: "Works on my machine.", 15: "You have reached the cloud.", 20: "Technically it’s a monolith.", 25: "Should this be microservices?",
  30: "The fox would like it noted that he’s fine.", 40: "This is just a space programme now.", 50: "Who approved this?", 60: "Touch grass? You can’t even see grass.",
};
interface Floor { x: number; w: number; off: number; tex: number; land: number }
interface Scrap extends Floor { y: number; vx: number; vy: number; rot: number }

/** Drop floors on a crooked tower. The fox is on the roof and has not noticed. */
export const createStack: GameFactory = (env) => {
  const c = env.canvas.getContext("2d")!;
  const r = rng(Date.now());
  let w = 1, h = 1, dpr = 1, u = 1, fh = 58, full = 240, swing = 300, base = 0;
  let tex: HTMLCanvasElement[][] = [];
  let art: Record<string, HTMLCanvasElement[]> = {};
  let floors: Floor[] = [];
  let scraps: Scrap[] = [];
  let sparks: { x: number; y: number; vx: number; vy: number; age: number; col: string }[] = [];
  let cur = { phase: 0, w: 0, off: 0, tex: 0, drop: -1, vy: 0, x: 0 };
  let cam = 0, streak = 0, over = 0, shake = 0, begun = false, flash = 0;
  const hero = { y: 0, vy: 0, fall: false, x: 0, rot: 0 };

  const cel = (bw: number, bh: number, ox: number, oy: number, s: number, draw: (p: Pen) => void) =>
    [0, 1, 2].map((i) => {
      const l = layer(bw * s, bh * s, dpr);
      l.c.scale(s, s);
      l.c.translate(ox, oy);
      draw(new Pen(l.c, rng(i * 977 + bw)));
      return l.cv;
    });

  function resize(nw: number, nh: number, nd: number) {
    const old = full;
    w = nw; h = nh; dpr = nd;
    u = clamp(Math.min(w / 620, h / 800), 0.48, 1.35);
    fh = 60 * u;
    full = Math.min(250 * u, w * 0.6);
    swing = Math.min(w * 0.5 - 20, 360 * u);
    base = h * 0.8;
    for (const f of floors) { f.x *= full / old; f.w *= full / old; f.off *= full / old; }
    cur.w *= full / old; cur.off *= full / old;
    tex = PAINT.map((col, n) => [0, 1].map((i) => {
      const l = layer(full, fh, dpr);
      const p = new Pen(l.c, rng(n * 50 + i * 7), 0.7);
      const e = 2;
      p.shape([[-20, e], [full / 2, e], [full + 20, e], [full + 20, fh - e], [full / 2, fh - e], [-20, fh - e]] as P[], col, { lw: 2 * u, miss: 0 });
      const step = 62 * u;
      for (let x = step * 0.6; x < full; x += step) {
        const ww = 11 * u, y0 = 15 * u, y1 = 44 * u;
        if ((n + Math.round(x / step)) % 3 === 0) p.oval(x, (y0 + y1) / 2, 12 * u, 12 * u, "#ffe28a", { lw: 1.6 * u });
        else p.shape([[x - ww, y1], [x - ww, y0 + 6 * u], [x, y0], [x + ww, y0 + 6 * u], [x + ww, y1]], "#ffe28a", { lw: 1.6 * u });
        p.ink([[x, y0 + 2 * u], [x, y1]], false, 1.1 * u);
      }
      p.ink([[0, fh - 7 * u], [full, fh - 7 * u]], false, 1.1 * u);
      return l.cv;
    }));
    art = {
      fox: cel(220, 190, 112, 182, u * 0.52, (p) => fox(p, false)),
      foxUp: cel(220, 190, 112, 182, u * 0.52, (p) => fox(p, true)),
      cloud: cel(212, 96, 106, 84, u, (p) => cloudCel(p, false)),
      sun: cel(124, 124, 62, 62, u * 1.3, (p) => sunFace(p, true)),
      moon: cel(124, 124, 62, 62, u * 1.3, (p) => moonFace(p, true, clamp(moonPhase(new Date()), 0.1, 0.9))),
      house: cel(210, 216, 105, 202, u * 0.8, (p) => mushroom(p, "#cf6a55", false)),
    };
  }
  const put = (id: string, x: number, y: number, bw: number, bh: number, ox: number, oy: number, s: number, t: number, rot = 0, alpha = 1) => {
    c.save();
    c.globalAlpha = alpha;
    c.translate(x, y);
    c.rotate(rot);
    c.drawImage(art[id][Math.floor(t * 4.5 + ox) % 3], -ox * s, -oy * s, bw * s, bh * s);
    c.restore();
  };

  const top = () => floors.length;
  /** Screen height of the underside of floor i. */
  const lvl = (i: number) => base - i * fh + cam;
  const sway = (i: number, t: number) => Math.sin(t * 1.15) * Math.min(26 * u, i * i * 0.014 * u) * clamp(i / Math.max(6, top()));

  function next() {
    const last = floors[top() - 1];
    cur = { phase: top() % 2 ? -Math.PI / 2 : Math.PI / 2, w: last.w, off: between(r, 0, full - last.w), tex: (cur.tex + 1 + Math.floor(r() * 3)) % PAINT.length, drop: -1, vy: 0, x: 0 };
  }
  function restart() {
    floors = [{ x: 0, w: full, off: 0, tex: 2, land: 0 }];
    scraps = []; sparks = [];
    cam = streak = over = shake = flash = 0;
    begun = false;
    Object.assign(hero, { y: 0, vy: 0, fall: false, x: 0, rot: 0 });
    next();
    env.score(0);
    env.stat("");
  }

  function drop() {
    if (over || cur.drop >= 0) return;
    if (!begun) { begun = true; env.begun(); }
    cur.drop = 0;
    cur.vy = 300 * u;
    hero.vy = 520 * u;
    env.sound("whoosh");
  }

  function land() {
    const last = floors[top() - 1];
    const d = cur.x - last.x;
    const y = lvl(top()) - fh;
    if (Math.abs(d) >= (last.w + cur.w) / 2 - 3) {
      scraps.push({ x: cur.x, w: cur.w, off: cur.off, tex: cur.tex, land: 0, y, vx: Math.sign(d) * 60, vy: 0, rot: 0 });
      over = 1.6;
      hero.fall = true;
      hero.vy = 380 * u;
      env.sound("fail");
      env.say(pick(r, ["Stack overflow.", "Maximum call stack size exceeded.", "Have you tried asking on a forum?"]), w / 2, h * 0.38);
      return;
    }
    let { x, w: fw, off } = cur;
    if (Math.abs(d) < 8 * u) {
      x = last.x;
      streak++;
      flash = 1;
      if (streak >= 3) { const grow = Math.min(full - fw, 16 * u); fw += grow; off = Math.max(0, Math.min(off, full - fw)); }
      env.sound("chime");
      env.stat(streak > 1 ? `Perfect x${streak}` : "Perfect");
      for (let i = 0; i < 12 + streak * 4; i++) sparks.push({ x: x + between(r, -fw / 2, fw / 2), y: y + fh, vx: between(r, -150, 150) * u, vy: between(r, -260, -40) * u, age: 0, col: pick(r, ["#ffe28a", "#fdf6e3", "#e39a94"]) });
    } else {
      streak = 0;
      env.stat("");
      const keep = last.w / 2 + cur.w / 2 - Math.abs(d);
      const l = Math.max(last.x - last.w / 2, cur.x - cur.w / 2);
      const cut = cur.w - keep;
      const left = l - (cur.x - cur.w / 2);
      const side = Math.sign(d);
      scraps.push({ x: side > 0 ? l + keep + cut / 2 : l - cut / 2, w: cut, off: side > 0 ? off + keep : off, tex: cur.tex, land: 0, y, vx: side * between(r, 60, 130) * u, vy: -60 * u, rot: 0 });
      x = l + keep / 2; fw = keep; off += left;
      shake = 7;
      env.sound("thud");
    }
    floors.push({ x, w: fw, off, tex: cur.tex, land: 1 });
    const n = top() - 1;
    env.score(n);
    if (QUIPS[n]) env.say(QUIPS[n], w / 2, h * 0.3);
    next();
  }

  function block(f: Floor, x: number, y: number, t: number, i: number) {
    const im = tex[f.tex][(Math.floor(t * 4) + i) & 1];
    const sw = Math.max(1, Math.min(im.width, f.w * dpr));
    c.drawImage(im, clamp(f.off * dpr, 0, im.width - sw), 0, sw, im.height, x - f.w / 2, y, f.w, fh);
    c.strokeStyle = INK;
    c.lineWidth = 2.4 * u;
    c.beginPath();
    c.moveTo(x - f.w / 2, y + 2); c.lineTo(x - f.w / 2 + Math.sin(i) * 1.5, y + fh - 1);
    c.moveTo(x + f.w / 2, y + 2); c.lineTo(x + f.w / 2 + Math.cos(i) * 1.5, y + fh - 1);
    c.stroke();
  }

  function backdrop(t: number, now: Sky) {
    const f = cam / fh;
    let i = 0;
    while (i < SKY.length - 2 && f > SKY[i + 1][0]) i++;
    const p = clamp((f - SKY[i][0]) / (SKY[i + 1][0] - SKY[i][0]));
    const path = { w, hz: h * 0.7, from: 0.08, to: 0.92, low: 0.95, high: 0.3 };
    for (const [id, o, a] of [["moon", now.moon, now.night], ["sun", now.sun, now.sun.up > -0.35 ? 1 : 0]] as const) {
      const q = place(o, path);
      if (a > 0) put(id, q.x, q.y + cam * 0.3, 124, 124, 62, 62, u * 1.3, t, Math.sin(t * 0.6) * 0.08, a);
    }
    const stars = Math.max(now.night, clamp((f - 24) / 14));
    if (stars > 0) for (let n = 0; n < 70; n++) {
      c.fillStyle = fade("#fdf6e3", stars * (0.5 + 0.5 * Math.sin(t * 2 + n * 3)));
      disc(c, (n * 173.7) % w, ((n * 97.3 + cam * 0.12) % h), 1 + (n % 3) * 0.7);
    }
    // The ground's sky by the clock, giving way to the climb's own.
    const g = c.createLinearGradient(0, 0, 0, h);
    const own = clamp(f / 30), low = STORY_SKY;
    for (const [at, k] of [[0, 1], [1, 2]] as const) {
      const [a, b, d] = low[at * 2];
      g.addColorStop(at, own < 1 ? hue(a, b, d, now) : mix(SKY[i][k], SKY[i + 1][k], p));
    }
    if (own > 0 && own < 1) {
      const e = c.createLinearGradient(0, 0, 0, h);
      e.addColorStop(0, mix(SKY[i][1], SKY[i + 1][1], p, own));
      e.addColorStop(1, mix(SKY[i][2], SKY[i + 1][2], p, own));
      c.fillStyle = e;
      c.fillRect(-20, -20, w + 40, h + 40);
    }
    c.fillStyle = g;
    c.fillRect(-20, -20, w + 40, h + 40);
  }
  function passing(t: number) {
    const f = cam / fh;
    // Things you pass on the way up, each fixed at its own height.
    for (let n = 0; n < 16; n++) {
      const y = h * 0.42 - n * 210 * u + cam * 0.62;
      if (y < -120 || y > h + 120) continue;
      const x = (((n * 271 + t * (8 + (n % 4) * 5)) % (w + 260)) + w + 260) % (w + 260) - 130;
      put("cloud", x, y, 212, 96, 106, 84, u * (0.6 + (n % 3) * 0.25), t, 0, clamp(1 - (f - 30) / 14));
    }
    planet(w * 0.8, h * 0.24 - 34 * fh * 0.4 + cam * 0.4, 46 * u, "#e39a94", true);
    planet(w * 0.2, h * 0.3 - 52 * fh * 0.4 + cam * 0.4, 30 * u, "#7fae9b", false);
    const ufo = h * 0.3 - 46 * fh * 0.6 + cam * 0.6;
    if (ufo > -60 && ufo < h) {
      const x = w / 2 + Math.sin(t * 0.7) * w * 0.38;
      c.fillStyle = "#bfe6dd"; disc(c, x, ufo - 9 * u, 17 * u, 15 * u); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
      c.fillStyle = "#b9b4c9"; disc(c, x, ufo, 42 * u, 12 * u); c.stroke();
      c.fillStyle = "#ffe28a"; for (const d of [-24, 0, 24]) disc(c, x + d * u, ufo + 2 * u, 4 * u);
    }
  }
  function planet(x: number, y: number, s: number, col: string, ring: boolean) {
    if (y < -90 || y > h + 90) return;
    c.fillStyle = col; disc(c, x, y, s); c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke();
    if (ring) { c.beginPath(); c.ellipse(x, y, s * 1.7, s * 0.42, -0.3, 0, TAU); c.strokeStyle = "#fdf6e3"; c.lineWidth = 5 * u; c.stroke(); }
  }
  function hillside(k: Ctx, fn: (x: number) => number, col: string) {
    k.beginPath(); k.moveTo(-20, h * 3); for (let x = -20; x <= w + 20; x += 10) k.lineTo(x, fn(x)); k.lineTo(w + 20, h * 3);
    k.fillStyle = col; k.fill(); k.strokeStyle = INK; k.lineWidth = 2.4; k.stroke();
  }

  function frame(t: number, dt: number) {
    const want = Math.max(0, (top() - 3.2) * fh);
    cam += (want - cam) * Math.min(1, dt * 5);
    shake *= Math.pow(0.01, dt);
    flash = Math.max(0, flash - dt * 3);

    const speed = Math.min(4.6, 1.75 + top() * 0.06);
    const gap = 148 * u;
    if (!over) {
      if (cur.drop < 0) { cur.phase += dt * speed; cur.x = Math.sin(cur.phase) * swing; }
      else { cur.vy += 3600 * u * dt; cur.drop += cur.vy * dt; if (cur.drop >= gap) land(); }
    } else if (over > 0) { over -= dt; if (over <= 0) { over = -1; env.over(top() - 1); } }

    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const now = env.sky();
    c.clearRect(0, 0, w, h);
    passing(t);
    c.save();
    c.translate(Math.sin(t * 80) * shake * u, Math.cos(t * 67) * shake * u * 0.6);
    if (cam < h) {
      hillside(c, (x) => h * 0.68 - Math.sin((x / w) * 4) * h * 0.05 + cam * 0.7, "#b5cf9c");
      put("house", w * 0.14, h * 0.78 + cam * 0.85, 210, 216, 105, 202, u * 0.8, t);
      hillside(c, (x) => base - 4 + Math.sin((x / w) * 5 + 1) * 8 + cam, "#8fb87c");
      put("house", w * 0.87, base + 34 * u + cam, 210, 216, 105, 202, u * 0.62, t);
      c.strokeStyle = INK;
      c.lineWidth = 2 * u;
      c.beginPath();
      for (let i = 0; i < 34; i++) {
        const x = (i * 137.5) % w, y = base + 26 * u + ((i * 61.8) % (h * 0.2)) + cam, b = Math.sin(t * 1.4 + i) * 2;
        for (const d of [-5, 0, 5]) { c.moveTo(x + d * u, y); c.lineTo(x + d * 1.7 * u + b, y - (d ? 11 : 15) * u); }
      }
      c.stroke();
      for (let i = 0; i < 11; i++) { c.fillStyle = PAINT[(i * 5) % 6]; disc(c, (i * 211.3 + 40) % w, base + 34 * u + ((i * 47) % (h * 0.17)) + cam, 5.5 * u); }
    }
    darken(c, w, h, now.night * 0.56 * clamp(1 - cam / fh / 30), "#1b2456");
    behind(c, () => backdrop(t, now));
    const cx = w / 2;
    floors.forEach((f, i) => {
      f.land = Math.max(0, f.land - dt * 4);
      const y = lvl(i) - fh;
      if (y > h + fh) return;
      block(f, cx + f.x + sway(i, t), y + Math.sin(f.land * Math.PI) * 5 * u, t, i);
    });
    const last = floors[top() - 1];
    const tilt = sway(top() - 1, t);
    if (flash > 0) {
      c.strokeStyle = fade("#fffbe0", flash); c.lineWidth = 5 * u;
      const g = (1 - flash) * 30 * u;
      c.strokeRect(cx + last.x + tilt - last.w / 2 - g, lvl(top()) - g, last.w + g * 2, fh + g * 2);
    }

    // The fox hops as each floor lands underneath him.
    hero.vy -= 1900 * u * dt;
    hero.y += hero.vy * dt;
    if (!hero.fall && hero.y < 0) { hero.y = 0; hero.vy = 0; }
    if (hero.fall) { hero.x += 150 * u * dt; hero.rot += dt * 3; } else hero.x += (last.x - hero.x) * Math.min(1, dt * 10);
    const lift = !hero.fall && cur.drop >= 0 ? Math.max(0, cur.drop - (gap - fh)) : 0;
    put(hero.fall || hero.y > 8 ? "foxUp" : "fox", cx + hero.x + tilt, lvl(top()) - hero.y - lift + 4, 220, 190, 112, 182, u * 0.52, t, hero.rot);

    if (!over) {
      const y = lvl(top()) - fh - gap + Math.max(0, cur.drop);
      const x = cx + cur.x + tilt;
      if (cur.drop < 0) {
        c.strokeStyle = INK; c.lineWidth = 2 * u;
        c.beginPath(); c.moveTo(x - cur.w * 0.3, y); c.lineTo(x, y - 40 * u); c.lineTo(x + cur.w * 0.3, y); c.moveTo(x, y - 40 * u); c.lineTo(x + Math.sin(cur.phase) * 14, -20); c.stroke();
      }
      block({ ...cur, land: 0 }, x, y, t, top());
    }
    scraps = scraps.filter((s) => s.y < h + 200);
    for (const s of scraps) {
      s.vy += 1700 * u * dt; s.y += s.vy * dt; s.x += s.vx * dt; s.rot += Math.sign(s.vx) * dt * 3.4;
      c.save(); c.translate(cx + s.x, s.y + fh / 2); c.rotate(s.rot); block(s, 0, -fh / 2, t, 1); c.restore();
    }
    sparks = sparks.filter((s) => (s.age += dt) < 0.8);
    for (const s of sparks) { s.vy += 700 * u * dt; s.x += s.vx * dt; s.y += s.vy * dt; c.fillStyle = s.col; disc(c, cx + s.x, s.y, 5 * u * (1 - s.age / 0.8)); }
    c.restore();
  }

  return {
    resize, restart, frame,
    down: drop,
    move() {}, up() {},
    key(code, down) { if (down && (code === "Space" || code === "ArrowDown")) drop(); },
    stop() {},
  };
};
