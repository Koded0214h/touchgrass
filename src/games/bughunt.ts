import { between, clamp, layer, pick, rng } from "@/scenes/util";
import type { GameFactory } from "./types";

const COL: Record<string, string> = { r: "#e0463c", R: "#8f2833", k: "#1b2a2e", w: "#fff6dc", y: "#ffd75e", p: "#b06ad8", P: "#6b3b8f", g: "#2f7a52", G: "#1f5745", o: "#ee9a3c", W: "#dccfae", c: "#6be0d2", C: "#2c8f94" };
const ART: Record<string, [string[], string[]]> = {
  beetle: [["..k...k..", "w..k.k..w", "wwrrrrrww", ".wrkrkrw.", "..rRrRr..", ".krrRrrk.", "k.rrRrr.k", "...rrr..."], ["..k...k..", "...k.k...", "..rrrrr..", "wwrkrkrww", "wwrRrRrww", ".krrRrrk.", "k.rrRrr.k", "...rrr..."]],
  moth: [["pp.....pp", "pPp...pPp", ".pPpkpPp.", "..pykyp..", ".pPpkpPp.", "pPp.k.pPp", "pp.....pp"], ["...ppp...", "..pPkPp..", "..pPkPp..", "..pykyp..", "..pPkPp..", "..pPkPp..", "...p.p..."]],
  heisen: [["..c...c..", "...c.c...", ".ccccccc.", ".cwkcwkc.", ".cCcccCc.", "..cCCCc..", ".c.c.c.c."], ["..c...c..", "...c.c...", ".ccccccc.", ".ckwckwc.", ".cCcccCc.", "..cCCCc..", "c.c...c.c"]],
  duck: [["....gg.....", "...gkgg....", "..oogg.....", "....ww.....", "ww.wwwwwwww", ".wwwwwwwww.", "..WWwwww..."], ["....gg.....", "...gkgg....", "..oogg.....", "....wwwwwww", "...wwwwwww.", "..wwwwwwww.", ".WWWwwww..."]],
};
const GLYPH: Record<string, string[]> = {
  "0": ["111", "101", "101", "101", "111"], "1": ["010", "110", "010", "010", "111"], "2": ["111", "001", "111", "100", "111"], "3": ["111", "001", "111", "001", "111"], "4": ["101", "101", "111", "001", "001"],
  "5": ["111", "100", "111", "001", "111"], "6": ["111", "100", "111", "101", "111"], "7": ["111", "001", "010", "010", "010"], "8": ["111", "101", "111", "101", "111"], "9": ["111", "101", "111", "001", "111"],
  "+": ["000", "010", "111", "010", "000"], x: ["000", "101", "010", "101", "000"],
};
type Kind = "beetle" | "moth" | "heisen" | "duck" | "boss";
interface Critter { kind: Kind; x: number; y: number; vx: number; vy: number; k: number; hp: number; max: number; flash: number; gone: number }
const POINTS = { beetle: 10, moth: 25, heisen: 50, duck: 0, boss: 300 };

/** A shooting gallery on the pixel lake. Bugs that reach the top are in production now. */
export const createBugHunt: GameFactory = (env) => {
  const c = env.canvas.getContext("2d")!;
  const r = rng(Date.now());
  let w = 1, h = 1, W = 1, H = 1, S = 4;
  let list: Critter[] = [];
  let bits: { x: number; y: number; vx: number; vy: number; age: number; col: string }[] = [];
  let pops: { x: number; y: number; age: number; text: string }[] = [];
  let shots: { x: number; y: number; age: number }[] = [];
  let aim = { x: -99, y: -99 };
  let score = 0, combo = 0, lives = 3, kills = 0, clock = 0, next = 0, boss = 25, over = 0, shake = 0, hurt = 0, begun = false;
  const sprites = Object.fromEntries(
    Object.entries(ART).map(([k, f]) => [k, f.map((rows) => {
      // Bugs get a pale outline so they stand out from the scenery. Ducks belong to it.
      const { cv, c: q } = layer(rows[0].length + 2, rows.length + 2);
      const each = (f: (x: number, y: number, ch: string) => void) => rows.forEach((row, y) => [...row].forEach((ch, x) => ch !== "." && f(x + 1, y + 1, ch)));
      q.fillStyle = "#fff6dc";
      if (k !== "duck") each((x, y) => { q.fillRect(x - 1, y, 3, 1); q.fillRect(x, y - 1, 1, 3); });
      each((x, y, ch) => { q.fillStyle = COL[ch]; q.fillRect(x, y, 1, 1); });
      return cv;
    })]),
  );
  const tell = () => env.stat(`${lives} ${lives === 1 ? "life" : "lives"}${combo > 2 ? `, x${mult()} combo` : ""}`);
  const mult = () => 1 + Math.min(4, Math.floor(combo / 4));

  function spawn() {
    const p = r();
    const hard = clamp(clock / 70);
    const kind: Kind = p < 0.17 ? "duck" : p < 0.17 + 0.22 * hard ? "heisen" : p < 0.5 + 0.1 * hard ? "moth" : "beetle";
    const sp = 1 + hard * 1.25;
    if (kind === "duck") {
      const d = r() < 0.5 ? 1 : -1;
      list.push({ kind, x: d > 0 ? -14 : W + 4, y: between(r, H * 0.12, H * 0.5), vx: d * between(r, 26, 42) * sp, vy: 0, k: r() * 9, hp: 1, max: 1, flash: 0, gone: 0 });
      return;
    }
    list.push({ kind, x: between(r, W * 0.1, W * 0.86), y: H * 0.86, vx: between(r, -26, 26) * sp, vy: -between(r, 24, 36) * sp * (kind === "moth" ? 1.25 : 1), k: r() * 9, hp: 1, max: 1, flash: 0, gone: 0 });
  }
  function burst(x: number, y: number, cols: string[], n: number, power = 60) {
    for (let i = 0; i < n; i++) bits.push({ x, y, vx: between(r, -power, power), vy: between(r, -power * 1.2, power * 0.4), age: 0, col: pick(r, cols) });
  }
  function lose(text: string, x: number, y: number) {
    lives--;
    combo = 0;
    hurt = 0.35;
    shake = 4;
    env.sound("fail");
    env.say(text, clamp(x * S, 40, w - 40), clamp(y * S, 150, h));
    tell();
    if (lives <= 0) { over = 1.1; list.forEach((q) => burst(q.x + 5, q.y + 4, ["#fff6dc", "#ffd75e"], 6)); list = []; }
  }

  function shoot(px: number, py: number) {
    if (over) return;
    if (!begun) { begun = true; env.begun(); }
    const x = px / S, y = py / S;
    shots.push({ x, y, age: 0 });
    shake = Math.max(shake, 1.5);
    env.sound("zap");
    const reach = Math.max(9, 30 / S);
    let hit: Critter | null = null, near = reach;
    for (const q of list) {
      const big = q.kind === "boss";
      const d = Math.hypot(q.x + (big ? 18 : 4.5) - x, q.y + (big ? 16 : 4) - y) - (big ? 16 : 0);
      if (d < near) [hit, near] = [q, d];
    }
    if (!hit) { combo = 0; tell(); return; }
    if (hit.kind === "duck") {
      list = list.filter((q) => q !== hit);
      burst(hit.x + 5, hit.y + 3, ["#fff6dc", "#dccfae", "#2f7a52"], 16);
      lose(pick(r, ["That was a feature!", "The duck was helping you debug!", "Works as intended. Worked."]), hit.x, hit.y);
      return;
    }
    hit.hp--;
    hit.flash = 0.09;
    combo++;
    if (hit.hp > 0) { burst(x, y, ["#e0463c", "#ffd75e"], 6); score += 5; env.score(score); tell(); return; }
    kills++;
    const got = POINTS[hit.kind] * mult();
    score += got;
    pops.push({ x: hit.x, y: hit.y, age: 0, text: `+${got}` });
    burst(hit.x + (hit.kind === "boss" ? 18 : 4), hit.y + (hit.kind === "boss" ? 16 : 4), hit.kind === "moth" ? ["#b06ad8", "#6b3b8f", "#ffd75e"] : hit.kind === "heisen" ? ["#6be0d2", "#fff6dc"] : ["#e0463c", "#8f2833", "#ffd75e"], hit.kind === "boss" ? 90 : 18, hit.kind === "boss" ? 120 : 60);
    if (hit.kind === "boss") { shake = 10; env.sound("thud"); env.say("Legacy code deleted. Nobody noticed.", w / 2, h * 0.4); }
    list = list.filter((q) => q !== hit);
    env.sound("blip");
    env.score(score);
    tell();
  }

  function text(s: string, x: number, y: number, col: string) {
    for (const [dx, dy, q] of [[1, 1, "#1b2a2e"], [0, 0, col]] as const) {
      c.fillStyle = q;
      [...s].forEach((ch, i) => GLYPH[ch]?.forEach((row, gy) => [...row].forEach((b, gx) => { if (b === "1") c.fillRect(Math.round(x) + i * 4 + gx + dx, Math.round(y) + gy + dy, 1, 1); })));
    }
  }

  function frame(t: number, dt: number) {
    clock += dt;
    env.scene.frame(t, dt, clamp(clock / 80));
    W = env.canvas.width; H = env.canvas.height;
    S = (parseFloat(env.canvas.style.width) || w) / W;
    if (over > 0) { over -= dt; if (over <= 0) { over = -1; env.over(score); } }
    if (over === 0) {
      next -= dt;
      if (next <= 0) { spawn(); next = between(r, 0.55, 1.15) * (1.15 - clamp(clock / 80) * 0.65); }
      if (kills >= boss) {
        boss += 30;
        list.push({ kind: "boss", x: W / 2 - 18, y: H * 0.86, vx: 30, vy: -9, k: 0, hp: 12, max: 12, flash: 0, gone: 0 });
        env.say("Uh oh. Legacy code.", w / 2, h * 0.5);
      }
    }
    shake *= Math.pow(0.002, dt);
    c.save();
    if (shake > 0.4) {
      // Kick the whole picture a pixel or two.
      const ox = Math.round(Math.sin(t * 90) * shake), oy = Math.round(Math.cos(t * 70) * shake);
      c.drawImage(env.canvas, ox, oy);
      c.translate(ox, oy);
    }
    for (const q of [...list]) {
      q.flash = Math.max(0, q.flash - dt);
      if (q.kind === "beetle") { q.x += (q.vx + Math.sin(t * 3 + q.k) * 20) * dt; q.y += q.vy * dt; }
      else if (q.kind === "moth") { q.x += Math.sin(t * 4.2 + q.k) * 95 * dt; q.y += (q.vy + Math.cos(t * 8 + q.k) * 30) * dt; }
      else if (q.kind === "heisen") {
        q.x += q.vx * dt; q.y += q.vy * 0.85 * dt;
        q.gone = Math.max(0, q.gone - dt);
        // Moves when you look at it. Once.
        if (q.k > 0 && Math.hypot(q.x + 4 - aim.x, q.y + 4 - aim.y) < 20) { burst(q.x + 4, q.y + 4, ["#6be0d2"], 8, 30); q.x = clamp(q.x + (q.x > W / 2 ? -1 : 1) * between(r, 40, 80), 6, W - 16); q.k = -1; q.gone = 0.25; env.sound("whoosh"); }
      } else if (q.kind === "duck") { q.x += q.vx * dt; q.y += Math.sin(t * 2 + q.k) * 8 * dt; }
      else { q.x += q.vx * dt; q.y += q.vy * dt; if (q.x < 4 || q.x > W - 40) q.vx *= -1; q.x = clamp(q.x, 4, W - 40); }
      if (q.kind !== "duck" && q.kind !== "boss") { if (q.x < 3) q.vx = Math.abs(q.vx); if (q.x > W - 13) q.vx = -Math.abs(q.vx); q.x = clamp(q.x, 2, W - 12); }
      if (q.kind === "duck" ? q.x < -20 || q.x > W + 20 : q.y < -8) {
        list = list.filter((p) => p !== q);
        if (q.kind !== "duck") lose(q.kind === "boss" ? "Legacy code is in production. Again." : pick(r, ["Shipped to prod!", "It’s live. Customers found it.", "Straight into production."]), q.x, 16);
        if (over !== 0) break;
        continue;
      }
      if (q.gone > 0) continue;
      const set = sprites[q.kind === "boss" ? "beetle" : q.kind];
      const im = set[Math.floor(t * (q.kind === "duck" ? 7 : 12) + q.k) & 1];
      const k = q.kind === "boss" ? 4 : 1;
      const x = Math.round(q.x), y = Math.round(q.y);
      c.save();
      c.imageSmoothingEnabled = false;
      if (q.kind === "duck" && q.vx > 0) { c.translate(x + 12, y - 1); c.scale(-1, 1); c.drawImage(im, 0, 0); }
      else c.drawImage(im, x - k, y - k, im.width * k, im.height * k);
      c.restore();
      if (q.flash > 0) { c.fillStyle = "#fff6dc"; c.fillRect(x + 6, y + 6, 22, 18); }
      if (q.kind === "boss") { c.fillStyle = "#1b2a2e"; c.fillRect(x, y - 6, 36, 4); c.fillStyle = "#e0463c"; c.fillRect(x + 1, y - 5, Math.round((34 * q.hp) / q.max), 2); }
    }
    bits = bits.filter((b) => (b.age += dt) < 0.9);
    for (const b of bits) { b.vy += 170 * dt; b.x += b.vx * dt; b.y += b.vy * dt; c.fillStyle = b.col; c.fillRect(Math.round(b.x), Math.round(b.y), b.age < 0.4 ? 2 : 1, b.age < 0.4 ? 2 : 1); }
    pops = pops.filter((p) => (p.age += dt) < 0.9);
    for (const p of pops) text(p.text, p.x, p.y - p.age * 16, "#ffd75e");
    shots = shots.filter((s) => (s.age += dt) < 0.14);
    for (const s of shots) {
      const q = Math.round(3 + s.age * 60);
      c.fillStyle = "#fffbe0";
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-0.7, -0.7], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7]]) c.fillRect(Math.round(s.x + dx * q), Math.round(s.y + dy * q), 2, 2);
    }
    if (aim.x > 0) {
      const x = Math.round(aim.x), y = Math.round(aim.y);
      for (const [col, o] of [["#1b2a2e", 1], ["#fffbe0", 0]] as const) {
        c.fillStyle = col;
        c.fillRect(x - 7 + o, y + o, 4, 1); c.fillRect(x + 4 + o, y + o, 4, 1); c.fillRect(x + o, y - 7 + o, 1, 4); c.fillRect(x + o, y + 4 + o, 1, 4);
      }
      c.fillStyle = "#e0463c"; c.fillRect(x, y, 1, 1);
    }
    c.restore();
    if (hurt > 0) { hurt -= dt; c.fillStyle = `rgba(224,70,60,${hurt})`; c.fillRect(0, 0, W, H); }
  }

  return {
    resize(nw, nh) { w = nw; h = nh; },
    restart() {
      list = []; bits = []; pops = []; shots = [];
      score = combo = kills = clock = over = shake = hurt = 0;
      lives = 3; boss = 25; next = 0.5; begun = false;
      env.scene.pointer(null);
      env.score(0);
      tell();
    },
    frame,
    down(x, y) { aim = { x: x / S, y: y / S }; shoot(x, y); },
    move(x, y) { aim = { x: x / S, y: y / S }; },
    up() {},
    key(code, down) {
      if (!down) return;
      if (aim.x < 0) aim = { x: W / 2, y: H / 2 };
      const d = 9;
      if (code === "ArrowLeft") aim.x = Math.max(2, aim.x - d);
      if (code === "ArrowRight") aim.x = Math.min(W - 2, aim.x + d);
      if (code === "ArrowUp") aim.y = Math.max(2, aim.y - d);
      if (code === "ArrowDown") aim.y = Math.min(H - 2, aim.y + d);
      if (code === "Space") shoot(aim.x * S, aim.y * S);
    },
    stop() { list = []; },
  };
};
