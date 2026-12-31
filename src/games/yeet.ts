import { bird, cumulus, strokes, treeline } from "@/scenes/paint";
import { behind, darken, heavens, hue } from "@/scenes/sky";
import { type Ctx, TAU, between, clamp, disc, fade, layer, lerp, pick, rng, vgrad } from "@/scenes/util";
import { drawRobot } from "./robot";
import type { GameFactory } from "./types";

const G = 1350;
const METRE = 12;
type Kind = "sheep" | "shroom" | "swamp" | "cat" | "token" | "balloon";
interface Thing { kind: Kind; x: number; y: number; hit: boolean; vx: number; vy: number; rot: number; k: number }

const LINES = {
  launch: ["You’re absolutely right!", "Great question!", "I’d be happy to he— AAAAAA", "Certainly!"],
  ground: ["I apologise for the confusion.", "Let me try a different approach.", "I see the issue now.", "That’s expected behaviour.", "Ow. Good feedback."],
  sheep: ["Baa-ckwards compatible.", "Sorry, sheep.", "Load balanced."],
  shroom: ["Scaling up!", "Boing."],
  swamp: ["Ugh. Legacy code.", "Who wrote this? Oh. Me."],
  cat: ["The cat has rejected your PR.", "Force pushed by a cat."],
  balloon: ["Series A!", "To the cloud!"],
  end: ["I have completed the task.", "Done! All tests pass.", "I’m going to need more tokens."],
};

/** Slingshot the agent as far as it will go. */
export const createYeet: GameFactory = (env) => {
  const c = env.canvas.getContext("2d")!;
  const r = rng(Date.now());
  let w = 0, h = 0, dpr = 1, u = 1, gy = 0, tile = 1200;
  let strips: { cv: HTMLCanvasElement; f: number; lift: number; y: number; h: number }[] = [];
  let clouds: { cv: HTMLCanvasElement; w: number; h: number; x: number; y: number }[] = [];
  let phase: "aim" | "fly" | "rest" = "aim";
  const bot = { x: 0, y: 130, vx: 0, vy: 0, rot: 0, spin: 0, squash: 0, dazed: 0 };
  const cam = { x: 0, y: 0, shake: 0 };
  let pull: { x: number; y: number } | null = null;
  let from: { x: number; y: number } | null = null;
  let charge = -1;
  let tokens = 3, rest = 0, ahead = 0, top = 0, burn = 0, shown = -1, warned = false;
  let things: Thing[] = [];
  let dust: { x: number; y: number; vx: number; vy: number; age: number; life: number; col: string; s: number }[] = [];

  const sx = (x: number) => (x - cam.x) * u + w * 0.28;
  const sy = (y: number) => gy - (y - cam.y) * u;
  const talk = (k: keyof typeof LINES, chance = 1) => {
    if (r() < chance) say(pick(r, LINES[k]));
  };
  // Beside the robot, not over it.
  const say = (text: string) => env.say(text, sx(bot.x) + 152 + 62 * u, sy(bot.y) + 40 * u);
  const tell = () => env.stat(tokens ? `${tokens} ${tokens === 1 ? "token" : "tokens"}` : "Out of tokens");

  function resize(nw: number, nh: number, nd: number) {
    w = nw; h = nh; dpr = nd;
    u = clamp(Math.min(h / 800, w / 760), 0.5, 1.4);
    gy = h * 0.8;
    tile = Math.ceil(Math.max(w, 1000));
    const s = rng(11);
    // Every strip repeats, so ridges are sums of whole waves.
    const ridge = (y: number, a: number, k: number) => (x: number) =>
      y - (Math.sin((x / tile) * TAU * k) * 0.6 + Math.sin((x / tile) * TAU * (k * 2 + 1) + 1) * 0.4 + 1) * a;
    // Only as tall as the part that can show; the strip in front hides the rest.
    const strip = (f: number, lift: number, y0: number, y1: number, paint: (k: Ctx) => void) => {
      const y = Math.floor(y0), sh = Math.ceil(y1) - y;
      const l = layer(tile, sh, dpr);
      l.c.translate(0, -y);
      paint(l.c);
      return { cv: l.cv, f, lift, y, h: sh };
    };
    const hill = (k: Ctx, fn: (x: number) => number, a: string, b: string, y0: number) => {
      k.beginPath();
      k.moveTo(0, h);
      for (let x = 0; x <= tile + 6; x += 6) k.lineTo(x, fn(x));
      k.lineTo(tile, h);
      k.fillStyle = vgrad(k, y0, h, [[0, a], [1, b]]);
      k.fill();
    };
    strips = [
      strip(0.12, 0.25, h * 0.4, h * 0.77, (k) => hill(k, ridge(h * 0.6, h * 0.075, 2), "#6fa7c4", "#c4e2dc", h * 0.42)),
      strip(0.25, 0.4, h * 0.5, h * 0.83, (k) => hill(k, ridge(h * 0.64, h * 0.045, 3), "#4f9390", "#a6d3b4", h * 0.5)),
      strip(0.45, 0.65, h * 0.58, h * 0.89, (k) => {
        const y = ridge(h * 0.7, h * 0.025, 2);
        treeline(k, s, tile, y, h * 0.032, ["#1f5a40", "#2b6d47", "#3d8450", "#589b57", "#7fb765"], 1.1, dpr);
        hill(k, y, "#4c9a50", "#7cbd58", h * 0.66);
      }),
      strip(1, 1, gy - 34 * u, h, (k) => {
        hill(k, () => gy - 14 * u, "#9ad357", "#2f7238", gy - 20 * u);
        strokes(k, s, 1100, () => [s() * tile, lerp(gy - 6 * u, h, s())], 13 * u, ["#c4e872", "#86c550", "#3f8a3f", "#2f7238"], 0.6);
      }),
    ];
    clouds = Array.from({ length: 6 }, (_, i) => {
      const cw = between(s, 170, 420) * Math.max(u, 0.8);
      return { ...cumulus(s, cw, cw * 0.34, dpr, { light: "#ffffff", mid: "#eef6fa", shade: "#a9c9de" }), x: (i / 6) * (w + 500), y: h * between(s, 0.02, 0.36) };
    });
  }

  function restart() {
    phase = "aim";
    Object.assign(bot, { x: 0, y: 130, vx: 0, vy: 0, rot: 0, spin: 0, squash: 0, dazed: 0 });
    Object.assign(cam, { x: 0, y: 0, shake: 0 });
    pull = from = null;
    charge = -1;
    tokens = 3; rest = burn = top = 0; shown = -1; warned = false;
    things = [];
    dust = [];
    ahead = 700;
    tell();
  }

  function populate() {
    while (ahead < bot.x + (w / u) * 1.6) {
      const p = r();
      const kind: Kind = p < 0.46 ? "sheep" : p < 0.68 ? "shroom" : p < 0.82 && things.findLast((q) => q.y === 0)?.kind !== "swamp" ? "swamp" : "cat";
      things.push({ kind, x: ahead, y: 0, hit: false, vx: 0, vy: 0, rot: 0, k: r() * 9 });
      if (r() < 0.5) things.push({ kind: r() < 0.3 ? "balloon" : "token", x: ahead + between(r, 60, 260), y: between(r, 170, 780), hit: false, vx: 0, vy: 0, rot: 0, k: r() * 9 });
      ahead += between(r, 230, 520);
    }
    things = things.filter((q) => q.x > cam.x - 700);
  }

  function puff(n: number, x: number, y: number, col: string, power = 220) {
    for (let i = 0; i < n; i++) dust.push({ x, y, vx: between(r, -power, power), vy: between(r, 0, power * 1.3), age: 0, life: between(r, 0.35, 0.9), col, s: between(r, 4, 13) });
  }

  function launch(dx: number, dy: number) {
    const max = 170 * u;
    const len = Math.min(Math.hypot(dx, dy), max);
    if (len < 26 * u) return;
    const a = Math.atan2(dy, dx);
    const v = 560 + (len / max) * 1150;
    bot.vx = Math.max(120, Math.cos(a) * v);
    bot.vy = Math.sin(a) * v;
    bot.spin = 7;
    phase = "fly";
    env.begun();
    env.sound("whoosh");
    talk("launch");
    puff(12, 0, 100, "#fff6dc");
  }

  function boost() {
    if (phase !== "fly") return;
    if (tokens <= 0) {
      if (!warned) say("Out of tokens. Usage resets in 5 hours.");
      warned = true;
      return;
    }
    tokens--;
    tell();
    bot.vy = Math.max(bot.vy, 0) * 0.4 + 640;
    bot.vx += 260;
    bot.spin += 6;
    burn = 0.45;
    cam.shake = 7;
    env.sound("whoosh");
  }

  function collide(q: Thing) {
    const dx = q.x - bot.x;
    if (q.kind === "token" || q.kind === "balloon") {
      if (Math.hypot(dx, q.y - bot.y) > 74) return;
      q.hit = true;
      if (q.kind === "token") { tokens++; warned = false; tell(); env.sound("coin"); puff(8, q.x, q.y, "#ffd84f", 160); }
      else { bot.vy = Math.max(bot.vy, 0) + 820; bot.vx += 120; env.sound("boing"); talk("balloon"); puff(12, q.x, q.y, "#ff8f7a", 260); }
      return;
    }
    if (Math.abs(dx) > (q.kind === "swamp" ? 80 : 58) || bot.y > 62 || bot.vy > 60) return;
    q.hit = true;
    bot.squash = 1;
    const fall = Math.abs(bot.vy);
    cam.shake = Math.min(18, 5 + fall / 90);
    if (q.kind === "sheep") {
      bot.vy = Math.max(610, fall * 0.92); bot.vx = bot.vx * 1.03 + 70;
      q.vx = bot.vx * 0.7; q.vy = between(r, 500, 900);
      env.sound("boing"); talk("sheep", 0.6); puff(14, q.x, 30, "#ffffff");
    } else if (q.kind === "shroom") {
      bot.vy = Math.max(1080, fall * 1.05); bot.vx += 40;
      env.sound("boing"); talk("shroom", 0.5);
    } else if (q.kind === "cat") {
      bot.vy = 520; bot.vx += 560; bot.spin = 22;
      env.sound("thud"); talk("cat"); puff(10, q.x, 40, "#ffb86b");
    } else {
      bot.vx *= 0.42; bot.vy = fall * 0.25; bot.spin *= 0.3;
      env.sound("plop"); talk("swamp"); puff(20, q.x, 10, "#6b5b3a", 260);
    }
  }

  function step(dt: number) {
    bot.vy -= G * dt;
    bot.vx *= 1 - 0.035 * dt;
    bot.x += bot.vx * dt;
    bot.y += bot.vy * dt;
    bot.rot += bot.spin * dt;
    top = Math.max(top, bot.y);
    for (const q of things) if (!q.hit) collide(q);
    if (bot.y < 34) {
      bot.y = 34;
      if (bot.vy < -170) {
        cam.shake = Math.min(20, -bot.vy / 70);
        puff(Math.min(16, Math.round(-bot.vy / 60)), bot.x, 4, pick(r, ["#7dbd4c", "#b6e067", "#a98457"]));
        bot.vy *= -0.52; bot.vx *= 0.74; bot.spin = bot.vx / 60 * (r() < 0.5 ? 0.7 : 1.1);
        bot.squash = 1; bot.dazed = 1;
        env.sound("thud");
        talk("ground", 0.45);
      } else {
        bot.vy = 0;
        bot.vx = Math.max(0, bot.vx - 620 * dt);
        bot.spin = bot.vx / 50;
        if (bot.vx > 90 && r() < 0.5) puff(1, bot.x - 20, 2, "#a98457", 90);
        if (bot.vx <= 4) {
          phase = "rest"; rest = 1.25;
          bot.rot = Math.round(bot.rot / TAU) * TAU + 0.25;
          talk("end");
        }
      }
    }
  }

  function frame(t: number, dt: number) {
    if (phase === "fly") {
      for (let i = 0; i < 2; i++) if (phase === "fly") step(dt / 2);
      const m = Math.max(0, Math.round(bot.x / METRE));
      if (m !== shown) env.score((shown = m));
    } else if (phase === "rest" && rest > 0 && (rest -= dt) <= 0) env.over(Math.round(bot.x / METRE));
    if (charge >= 0) {
      charge = Math.min(1, charge + dt * 0.9);
      pull = { x: 120 * u * charge, y: 120 * u * charge };
    }
    populate();
    bot.squash = Math.max(0, bot.squash - dt * 4);
    bot.dazed = Math.max(0, bot.dazed - dt);
    burn = Math.max(0, burn - dt);
    if (burn > 0) puff(3, bot.x - 14, bot.y, pick(r, ["#ffd84f", "#ff8f3c", "#ff5a45"]), 90);
    cam.x = Math.max(0, bot.x);
    const room = (gy / u) * 0.68;
    cam.y += (Math.max(0, bot.y - room) - cam.y) * Math.min(1, dt * 12);
    cam.shake *= Math.pow(0.02, dt);

    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const high = clamp(cam.y / 2600);
    c.clearRect(0, 0, w, h);
    const now = env.sky();
    c.save();
    c.translate(Math.sin(t * 71) * cam.shake * u, Math.cos(t * 83) * cam.shake * u);
    for (const q of clouds) {
      const span = w + 520;
      const x = ((((q.x - cam.x * u * 0.07 - t * 5) % span) + span) % span) - 470;
      c.drawImage(q.cv, x, q.y + cam.y * u * 0.16, q.w, q.h);
    }
    for (const s of strips) {
      const y = s.y + cam.y * u * s.lift;
      if (y > h) continue;
      const x0 = -((((cam.x * u * s.f) % tile) + tile) % tile);
      for (let x = x0; x < w; x += tile) c.drawImage(s.cv, x, y, tile + 0.6, s.h);
    }
    c.strokeStyle = "#f7fbff"; c.lineWidth = 2;
    if (now.night < 0.5) for (let i = 0; i < 4; i++) bird(c, ((i * 330 - cam.x * u * 0.3 + t * 30) % (w + 200) + w + 200) % (w + 200) - 100, h * 0.3 + i * 24 + cam.y * u * 0.3, 9, Math.sin(t * 7 + i));

    darken(c, w, h, now.night * 0.62);
    behind(c, () => {
      // Go high enough and it's night at any time of day.
      const dark = Math.max(now.night, high);
      const tone = (a: string, b: string, d: string) => hue(a, b, d, { dusk: now.dusk, night: dark });
      const drop = cam.y * u * 0.12;
      c.translate(0, drop);
      heavens(c, { ...now, night: dark }, t, { w, hz: h * 0.66, r: h * 0.034, from: 0.12, to: 0.88, low: 0.86, high: 0.2, tones: [] });
      c.translate(0, -drop);
      c.fillStyle = vgrad(c, 0, h, [[0, tone("#2f86cf", "#5b8cc4", "#0a1233")], [0.55, tone("#8ccbea", "#e9c3b4", "#25386f")], [0.8, tone("#dff3ee", "#ffdf9c", "#6f86b8")]]);
      c.fillRect(-20, -20, w + 40, h + 40);
    });

    const best = env.best() * METRE;
    if (best > 0) flag(sx(best), sy(0), `Best: ${env.best()} m`, "#ff5a45");
    for (let m = Math.max(50, Math.floor((cam.x - w / u) / METRE / 50) * 50); m < (cam.x + (w / u)) / METRE; m += 50) if (Math.abs(m * METRE - best) > 160) flag(sx(m * METRE), sy(0), `${m} m`, "#fbfaee");

    for (const q of things) {
      if (q.hit && q.kind === "sheep") { q.vy -= G * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += dt * 9; if (q.y < -300) continue; }
      if (q.hit && (q.kind === "token" || q.kind === "balloon")) continue;
      c.save();
      c.translate(sx(q.x), sy(q.y));
      c.scale(u, u);
      c.rotate(q.rot);
      thing(q, t);
      c.restore();
    }
    sling(t);
    // Shadow, so height reads.
    c.fillStyle = fade("#123527", 0.32 * clamp(1 - bot.y / 1200));
    disc(c, sx(bot.x), sy(0) + 4, 34 * u, 7 * u);

    dust = dust.filter((d) => (d.age += dt) < d.life);
    for (const d of dust) {
      d.vy -= 520 * dt; d.x += d.vx * dt; d.y = Math.max(0, d.y + d.vy * dt);
      c.globalAlpha = 1 - d.age / d.life;
      c.fillStyle = d.col;
      disc(c, sx(d.x), sy(d.y), d.s * u * (0.6 + d.age));
    }
    c.globalAlpha = 1;

    const held = phase === "aim" && pull;
    const b = held ? tug() : { x: 0, y: 0 };
    c.save();
    c.translate(sx(bot.x) - b.x, sy(bot.y) + b.y);
    c.scale(u * (1 + bot.squash * 0.28), u * (1 - bot.squash * 0.3));
    c.rotate(phase === "aim" ? (held ? Math.sin(t * 40) * 0.05 : Math.sin(t * 2) * 0.05) : bot.rot);
    drawRobot(c, t, phase === "rest" ? "asleep" : bot.dazed > 0.5 ? "dizzy" : phase === "fly" || held ? "panic" : "smug", phase === "fly" && bot.y > 40 ? 1 : 0);
    c.restore();
    if (phase === "aim") band(t);

    if (sy(bot.y) < -40 * u) {
      c.fillStyle = "#fbfaee";
      c.beginPath(); c.moveTo(sx(bot.x), 78); c.lineTo(sx(bot.x) - 12, 96); c.lineTo(sx(bot.x) + 12, 96); c.fill();
    }
    c.restore();
  }

  const tug = () => {
    const l = Math.hypot(pull!.x, pull!.y) || 1;
    const k = Math.min(1, (170 * u) / l) * 0.75;
    return { x: pull!.x * k, y: pull!.y * k };
  };
  function sling(t: number) {
    const x = sx(0), y = sy(0);
    if (x < -200) return;
    c.strokeStyle = "#5c3f2c"; c.lineWidth = 17 * u; c.lineCap = c.lineJoin = "round";
    c.beginPath(); c.moveTo(x, y + 6 * u); c.lineTo(x, y - 74 * u); c.lineTo(x - 30 * u, y - 146 * u); c.moveTo(x, y - 74 * u); c.lineTo(x + 32 * u, y - 146 * u); c.stroke();
    c.strokeStyle = "#8f6b47"; c.lineWidth = 6 * u; c.stroke();
    if (phase !== "aim") {
      c.strokeStyle = "#c8553d"; c.lineWidth = 6 * u;
      c.beginPath(); c.moveTo(x - 30 * u, y - 140 * u); c.quadraticCurveTo(x, y - (120 + Math.sin(t * 20) * 6) * u, x + 32 * u, y - 140 * u); c.stroke();
    }
  }
  function band(t: number) {
    const x = sx(0), y = sy(0);
    const b = pull ? tug() : { x: 0, y: 0 };
    const bx = sx(bot.x) - b.x, by = sy(bot.y) + b.y + 12 * u;
    c.strokeStyle = "#c8553d"; c.lineWidth = 7 * u;
    c.beginPath(); c.moveTo(x - 30 * u, y - 140 * u); c.lineTo(bx - 16 * u, by); c.lineTo(bx + 16 * u, by); c.lineTo(x + 32 * u, y - 140 * u); c.stroke();
    if (!pull) {
      // Show the gesture until someone makes it.
      const p = (t * 0.6) % 1;
      c.fillStyle = fade("#fbfaee", Math.sin(p * Math.PI));
      disc(c, bx - p * 110 * u, by + p * 70 * u, 13 * u);
      return;
    }
    const max = 170 * u, len = Math.min(Math.hypot(pull.x, pull.y), max), a = Math.atan2(pull.y, pull.x);
    const v = 560 + (len / max) * 1150;
    c.fillStyle = "#fbfaee";
    for (let i = 1; i < 12; i++) {
      const q = i * 0.055;
      disc(c, sx(Math.cos(a) * v * q), sy(130 + Math.sin(a) * v * q - 0.5 * G * q * q), (7 - i * 0.4) * u);
    }
  }
  function flag(x: number, y: number, text: string, col: string) {
    if (x < -120 || x > w + 120) return;
    c.fillStyle = "#6b4c34";
    c.fillRect(x - 3 * u, y - 96 * u, 6 * u, 100 * u);
    c.font = `${19 * u}px Itim, sans-serif`;
    const tw = c.measureText(text).width + 22 * u;
    c.fillStyle = col;
    c.beginPath(); c.roundRect(x, y - 98 * u, tw, 32 * u, [0, 10 * u, 10 * u, 0]); c.fill();
    c.fillStyle = col === "#fbfaee" ? "#17382b" : "#ffffff";
    c.fillText(text, x + 10 * u, y - 76 * u);
  }

  function thing(q: Thing, t: number) {
    if (q.kind === "sheep") {
      c.fillStyle = "#4d423c";
      for (const x of [-20, -9, 9, 20]) c.fillRect(x - 3, -16, 6, 18);
      c.fillStyle = "#fffdf5";
      for (const [x, y, s] of [[-22, -28, 15], [-8, -38, 17], [10, -38, 17], [24, -28, 14], [0, -24, 22]]) disc(c, x, y, s, s * 0.85);
      c.fillStyle = "#4d423c"; disc(c, -34, -32, 10, 12, 0.3);
      c.fillStyle = "#fff"; disc(c, -37, -35, 3.4, 4); c.fillStyle = "#111"; disc(c, -38, -35, 1.7, 2.2);
    } else if (q.kind === "shroom") {
      const s = q.hit ? 1 + Math.sin(t * 30) * 0.06 : 1;
      c.scale(s, 2 - s);
      c.fillStyle = "#fbf1d6"; c.beginPath(); c.roundRect(-15, -44, 30, 48, 10); c.fill();
      c.fillStyle = "#e0503f"; c.beginPath(); c.ellipse(0, -40, 56, 38, 0, Math.PI, TAU); c.fill();
      c.fillStyle = "#b93c31"; c.beginPath(); c.ellipse(0, -40, 56, 9, 0, 0, Math.PI); c.fill();
      c.fillStyle = "#fbf1d6"; disc(c, -26, -56, 9, 7); disc(c, 4, -66, 10, 7); disc(c, 30, -53, 8, 6);
    } else if (q.kind === "swamp") {
      c.fillStyle = "#4f4a2c"; disc(c, 0, 6, 92, 15);
      c.fillStyle = "#6f6a3a"; disc(c, -6, 3, 78, 10);
      c.fillStyle = "#93904f"; for (let i = 0; i < 4; i++) disc(c, -46 + i * 30, 2 + (i % 2) * 5, 5 + Math.sin(t * 3 + i * 2 + q.k) * 3);
      c.fillStyle = "#8f6b47"; c.fillRect(50, -44, 5, 50);
      c.fillStyle = "#f1e2b4"; c.beginPath(); c.roundRect(20, -64, 68, 26, 5); c.fill();
      c.fillStyle = "#4a3126"; c.font = "17px Itim, sans-serif"; c.textAlign = "center"; c.fillText("legacy", 54, -45); c.textAlign = "left";
    } else if (q.kind === "cat") {
      const hit = q.hit ? -1.1 : Math.sin(t * 4 + q.k) * 0.15;
      c.strokeStyle = "#e39a4c"; c.lineWidth = 8; c.beginPath(); c.moveTo(20, -8); c.quadraticCurveTo(44, -12, 40, -44 + Math.sin(t * 3) * 6); c.stroke();
      c.fillStyle = "#eda75a"; disc(c, 4, -24, 20, 27); disc(c, -6, -56, 19, 16);
      c.beginPath(); c.moveTo(-23, -60); c.lineTo(-22, -82); c.lineTo(-8, -70); c.moveTo(11, -60); c.lineTo(10, -82); c.lineTo(-3, -70); c.fill();
      c.fillStyle = "#355c33"; disc(c, -13, -58, 3, 4); disc(c, 0, -58, 3, 4);
      c.strokeStyle = "#4a2d1c"; c.lineWidth = 3; c.beginPath(); c.moveTo(-18, -66); c.lineTo(-9, -63); c.moveTo(5, -66); c.lineTo(-4, -63); c.stroke();
      c.save(); c.translate(-10, -34); c.rotate(hit); c.strokeStyle = "#eda75a"; c.lineWidth = 11; c.beginPath(); c.moveTo(0, 0); c.lineTo(-30, -8); c.stroke(); c.restore();
    } else if (q.kind === "token") {
      const s = Math.abs(Math.cos(t * 3 + q.k)) * 0.8 + 0.2;
      c.scale(s, 1);
      c.fillStyle = "#c98a1c"; disc(c, 0, 0, 27);
      c.fillStyle = "#ffd84f"; disc(c, 0, -1, 24);
      c.fillStyle = "#c98a1c"; c.font = "30px Itim, sans-serif"; c.textAlign = "center"; c.fillText("T", 0, 10); c.textAlign = "left";
    } else {
      c.translate(0, Math.sin(t * 1.6 + q.k) * 10);
      c.strokeStyle = "#fff"; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 34); c.quadraticCurveTo(8, 56, 0, 80); c.stroke();
      c.fillStyle = "#ff7d66"; disc(c, 0, 0, 32, 37); c.fillStyle = "#ffb3a2"; disc(c, -11, -13, 8, 11, 0.4);
      c.fillStyle = "#fff"; c.font = "26px Itim, sans-serif"; c.textAlign = "center"; c.fillText("VC", 0, 9); c.textAlign = "left";
    }
  }

  return {
    resize, restart, frame,
    down(x, y) {
      if (phase === "aim") { from = { x, y }; pull = { x: 0, y: 0 }; }
      else boost();
    },
    move(x, y) { if (phase === "aim" && from) pull = { x: from.x - x, y: y - from.y }; },
    up() {
      if (phase === "aim" && pull && from) launch(pull.x, pull.y);
      pull = from = null;
    },
    key(code, down) {
      if (code !== "Space") return;
      if (phase === "aim") {
        if (down && charge < 0) charge = 0;
        if (!down && charge >= 0) { const p = pull; charge = -1; pull = null; if (p) launch(p.x, p.y); }
      } else if (down) boost();
    },
    stop() {},
  };
};
