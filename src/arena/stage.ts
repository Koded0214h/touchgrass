import type { GameFactory } from "@/games/types";
import { TAU, between, clamp, disc, fade, lerp, pick, rng } from "@/scenes/util";
import type { WorldId } from "@/content/worlds";
import { darken } from "@/scenes/sky";
import type { FighterId } from "./fighters";
import { spark } from "./cast";
import { Puppet } from "./puppet";
import { type Ev, type ItemId, MOVES, Sim, type Thing } from "./sim";

/** What the page and the stage share. The page sets the top half; the stage fills in the rest. */
export interface Bout {
  /** You're always on the left. */
  pair: [FighterId, FighterId];
  world: WorldId;
  item: ItemId;
  /** Confetti if you win this one. */
  final: boolean;
  /** No shaking or zooming. */
  calm: boolean;
  /** How much of the bottom of the screen the page is covering, in pixels. */
  covered(): number;
  /** The fighters are standing there, waiting for the bell. */
  ready(): void;
  tick(sim: Sim): void;
  tell(e: Ev): void;
  done(sim: Sim): void;
  begin(): void;
  /** Throw the chosen item at a fighter, or at a spot on the field. */
  toss(at: { side: 0 | 1 } | { x: number }): void;
}

const WORDS = ["BONK!", "WHAM!", "REVERTED!", "SEGFAULT!", "FORCE PUSH!", "KILL -9!", "404!", "DEPRECATED!", "ROLLBACK!"];
const INK = "#1d1a26";

interface Bit { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; col: string; g: number }
interface Pop { x: number; y: number; age: number; life: number; text: string; size: number; col: string; star: boolean; tilt: number; seed: number }
interface Bubble { side: 0 | 1; text: string; age: number; lines: string[]; w: number }

export const createStage = (bout: Bout): GameFactory => (env) => {
  // The fight has its own canvas over the world's, so it works on top of any of them.
  const view = document.createElement("canvas");
  view.setAttribute("aria-hidden", "true");
  view.className = "absolute inset-0 size-full";
  const c = view.getContext("2d")!;
  const r = rng(Date.now());
  let w = 1, h = 1, dpr = 1, u = 1, gy = 0, home = 0, look = 0;
  let sim: Sim;
  let puppets: [Puppet, Puppet] = [new Puppet(), new Puppet()];
  let bits: Bit[] = [], pops: Pop[] = [], bubbles: Bubble[] = [];
  const cam = { x: 0, y: 0, z: 1, shake: 0, tx: 0, ty: 0 };
  let banner: { text: string; age: number; life: number } | null = null;
  let slow = 0, since = 0, told = false, chat = 0, chatter: 0 | 1 = 0, clock = 0, warn = 0, floor = 0;

  const X = (x: number) => w / 2 + x * u;

  function layout() {
    const tall = h > w;
    const half = tall ? 330 : 500;
    u = Math.min(w / (half * 2 + 60), h / 560);
    home = tall ? h * 0.7 : h * 0.79;
    return half;
  }
  function restart() {
    sim = new Sim(bout.pair[0], bout.pair[1], Math.floor(Math.random() * 2 ** 31), layout());
    if (!view.isConnected) env.canvas.after(view);
    gy = look = 0;
    puppets = [new Puppet(), new Puppet()];
    bits = []; pops = []; bubbles = [];
    banner = null;
    slow = since = warn = 0;
    told = false;
    chat = 0.9;
    view.style.cursor = "";
    env.canvas.style.transformOrigin = view.style.transformOrigin = "0 0";
    bout.tick(sim);
    bout.ready();
  }
  bout.begin = () => {
    sim.on = true;
    sim.t = 0;
    bubbles = [];
    banner = { text: "Fight!", age: 0, life: 0.9 };
    view.style.cursor = "crosshair";
    env.sound("bell");
  };
  bout.toss = (at) => {
    if (!sim.toss(bout.item, "x" in at ? at.x : sim.f[at.side].x + sim.f[at.side].vx * 0.3)) env.sound("fail");
  };

  function spray(n: number, x: number, y: number, cols: string[], speed: number, up = 0.4, g = 1500) {
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, v = speed * between(r, 0.3, 1);
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + speed * up, age: 0, life: between(r, 0.3, 0.75), size: between(r, 4, 12), col: pick(r, cols), g });
    }
  }
  const dust = (x: number, n: number, v = 260) => spray(n, x, 6, ["#e9dcae", "#cdbb83", "#a9cf6b"], v, 0.35, 500);
  const pop = (text: string, x: number, y: number, size: number, col: string, star = false, life = 0.8) => pops.push({ x, y, age: 0, life, text, size, col, star, tilt: between(r, -0.18, 0.18), seed: r() * 99 });

  function speak(side: 0 | 1, text: string) {
    bubbles = bubbles.filter((b) => b.side !== side);
    c.font = "24px Itim, sans-serif";
    const lines = [""];
    for (const word of text.split(" ")) {
      const next = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word;
      if (c.measureText(next).width > 250) lines.push(word);
      else lines[lines.length - 1] = next;
    }
    bubbles.push({ side, text, age: 0, lines, w: Math.max(...lines.map((l) => c.measureText(l).width)) });
  }

  function react(e: Ev) {
    bout.tell(e);
    if (e.type === "hit") {
      const v = puppets[e.side];
      v.flash = bout.calm ? 0 : e.heavy ? 0.1 : 0.06;
      v.squash = e.heavy ? 1 : 0.5;
      cam.shake = Math.max(cam.shake, e.heavy ? 17 : 5);
      spray(e.heavy ? 20 : 8, e.x, e.y, ["#ffe14d", "#ff8c2e", "#ffffff"], e.heavy ? 620 : 380);
      pop(`${Math.max(1, Math.round(e.dmg))}`, e.x, e.y + 60, e.heavy ? 54 : 36, "#ffffff", false, 0.7);
      if (e.heavy && e.cause !== "wall") pop(e.cause === "sheep" || e.cause === "stampede" ? "BAA!" : e.cause === "dash" ? "—" : pick(r, WORDS), e.x, e.y + 104, 46, "#ffe14d", true, 0.75);
      pops.push({ x: e.x, y: e.y, age: 0, life: 0.16, text: "", size: e.heavy ? 42 : 27, col: "#ffffff", star: true, tilt: 0, seed: r() * 99 });
      env.sound(e.heavy ? "smash" : "punch");
    } else if (e.type === "block") {
      spray(6, e.x, e.y, ["#bfe3ff", "#ffffff"], 300);
      pop("Blocked", e.x, e.y + 50, 30, "#bfe3ff");
      env.sound("knock");
    } else if (e.type === "refuse") {
      pop("REFUSED!", e.x, e.y + 104, 48, "#8fd8ff", true);
      cam.shake = 12;
      if (!bout.calm) puppets[e.side ? 0 : 1].flash = 0.08;
      env.sound("chime");
    } else if (e.type === "say") speak(e.side, e.text);
    else if (e.type === "swing") {
      if (e.move === "roast") env.sound("rumble");
      else if (e.move !== "right") env.sound("whoosh");
      if (e.move === "flykick" || e.move === "headbutt" || e.move === "refactor") dust(sim.f[e.side].x, 8);
    } else if (e.type === "poof") {
      spray(22, e.x, e.y, ["#ffffff", "#dfe6f2", "#b8c4d8"], 260, 0.1, -60);
      pop(e.text, e.x, e.y + 34, 34, "#ffffff");
      env.sound("fail");
    } else if (e.type === "stun") {
      if (e.by) pop("STUCK!", e.x, e.y + 50, 44, "#fff1c0", true, 1);
      else pop("RATE LIMITED!", e.x, e.y + 50, 44, "#ff6b57", true, 1);
      env.sound("smash");
      cam.shake = 14;
    } else if (e.type === "heal") {
      pop(e.by === e.side ? `+${Math.round(e.amount)} for rebranding` : `+${Math.round(e.amount)} for the enemy`, sim.f[e.side].x, 200, 34, "#a8f06e", false, 1.2);
      env.sound("chime");
    } else if (e.type === "land") {
      dust(e.x, Math.round(clamp(e.hard / 60, 3, 18)), 200 + e.hard * 0.2);
      cam.shake = Math.max(cam.shake, clamp(e.hard / 90, 2, 14));
      env.sound("thud");
    } else if (e.type === "pickup") {
      pop("+ tokens", e.x, e.y + 30, 38, "#ffd84f", false, 1);
      spray(14, e.x, 130, ["#ffd84f", "#fff3b0"], 340);
      env.sound("coin");
    } else if (e.type === "drop") env.sound("whoosh");
    else if (e.type === "grab") env.sound("boing");
    else if (e.type === "stampede") {
      warn = 1.5;
      env.sound("rumble");
    } else if (e.type === "sudden") banner = { text: "Context window closing!", age: 0, life: 1.6 };
    else if (e.type === "ko") {
      slow = 1.25;
      cam.shake = 26;
      banner = { text: "Out of tokens!", age: -0.35, life: 2.1 };
      spray(50, sim.f[e.side].x, 110, ["#ffe14d", "#ff8c2e", "#ff5a45", "#ffffff"], 900);
      view.style.cursor = "";
      env.sound("smash");
      env.sound("bell");
    }
  }

  function camera(t: number, dt: number) {
    const [a, b] = sim.f;
    const span = Math.abs(a.x - b.x) + 330;
    const high = Math.max(a.y, b.y);
    const loser = sim.loser;
    let z = sim.on ? clamp((sim.half * 2) / Math.max(span, 420), 1.03, h > w ? 1.45 : 1.3) : 1.12;
    let x = (a.x + b.x) / 2;
    if (loser && slow > 0) [z, x] = [1.55, loser.x];
    else if (loser) [z, x] = [1.25, sim.foe(loser).x * 0.7];
    if (high > 230) z = Math.min(z, 1.1);
    if (bout.calm) [z, x] = [1.03, 0];
    const k = 1 - Math.exp(-(slow > 0 ? 9 : 3.2) * dt);
    cam.z = lerp(cam.z, z, k);
    cam.x = lerp(cam.x, x, k);
    cam.shake *= Math.exp(-7.5 * dt);
    const s = bout.calm ? 0 : cam.shake;
    // Keep the ground where it is, and never show an edge.
    cam.tx = clamp(w / 2 - X(cam.x) * cam.z + Math.sin(t * 97) * s, w - w * cam.z, 0);
    cam.ty = clamp(gy - gy * cam.z + Math.cos(t * 83) * s, h - h * cam.z, 0);
  }

  function frame(t: number, real: number) {
    clock += real;
    // Stay in view above whatever the page has put at the bottom.
    if (look-- <= 0) {
      look = 12;
      const free = Math.max(h * 0.42, Math.min(home, h - bout.covered() - 14));
      if (!gy) gy = free;
      floor = free;
    }
    gy = lerp(gy, floor, 1 - Math.exp(-7 * real));
    let dt = real;
    if (slow > 0) {
      slow -= real;
      dt = real * 0.22;
    }
    // Small, even steps, so nobody punches through anybody.
    const n = Math.max(1, Math.ceil(dt / 0.0085));
    for (let i = 0; i < n; i++) sim.step(dt / n);
    for (const e of sim.events.splice(0)) react(e);
    if (!sim.on && !bout.calm && (chat -= real) < 0) {
      // Sizing each other up.
      sim.greet(chatter);
      chatter = chatter ? 0 : 1;
      chat = 3.1;
    }
    if (sim.loser && (since += real) > 3.1 && !told) {
      told = true;
      bout.done(sim);
    }
    bout.tick(sim);
    camera(t, real);

    env.scene.frame(t, real, env.sky());
    // Everything is painted as if the camera were at rest. Moving the finished canvas is free.
    env.canvas.style.transform = view.style.transform = `translate(${cam.tx}px, ${cam.ty}px) scale(${cam.z})`;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, view.width, view.height);
    c.setTransform(dpr * u, 0, 0, dpr * u, X(0) * dpr, gy * dpr);
    ground();
    darken(c, sim.half + 400, 700, env.sky().night * 0.5);

    for (const b of sim.f) {
      const k = clamp(1 - b.y / 900, 0.3);
      c.fillStyle = fade("#123527", 0.36 * k);
      disc(c, b.x, 7, (b.state === "down" || b.state === "ko" ? 104 : 66) * k, 13 * k);
    }
    for (const q of sim.things) if (q.kind === "runner" && q.age % 1 < 0.6) thing(q, t);
    for (const q of pops) if (q.star && q.text) burst(q);
    // Whoever is attacking goes in front.
    const order = sim.f[0].state === "move" || sim.f[0].state === "grab" ? [1, 0] : [0, 1];
    for (const i of order) {
      const b = sim.f[i], v = puppets[i];
      v.update(b, clock, sim.stop > 0 ? 0 : dt);
      const jig = sim.stop > 0 && v.flash > 0 ? Math.sin(clock * 190) * 5 : 0;
      if (sim.stop > 0) v.flash = Math.max(0, v.flash - real * 0.4);
      c.save();
      c.translate(b.x + jig, -b.y);
      v.draw(c, b, clock);
      c.restore();
      if (b.meter >= 100 && b.state !== "ko" && r() < 0.6) bits.push({ x: b.x + between(r, -46, 46), y: b.y + between(r, 10, 170), vx: 0, vy: between(r, 60, 190), age: 0, life: 0.5, size: between(r, 3, 7), col: "#ffe14d", g: -100 });
      if (b.hp < 30 && b.hp > 0 && !sim.loser && r() < 0.14) bits.push({ x: b.x + between(r, -20, 20), y: b.y + 170, vx: between(r, -20, 20), vy: 70, age: 0, life: 1, size: between(r, 8, 15), col: "#5b5866", g: -40 });
      if (b.state === "move" && b.move === "roast" && b.phase === "act" && !b.fake)
        for (let k = 0; k < 7; k++) bits.push({ x: b.x + b.face * 40, y: 150 + between(r, -8, 8), vx: b.face * between(r, 420, 820), vy: between(r, -150, 150), age: 0, life: between(r, 0.2, 0.42), size: between(r, 10, 27), col: pick(r, ["#ff5a2e", "#ff8c2e", "#ffc933", "#fff1b0"]), g: -300 });
      if (b.state === "move" && b.move === "think" && b.phase === "wind") thought(b.x, -230, b.s / MOVES.think.wind);
      if (b.state === "stunned" || (b.state === "down" && b.hp > 0)) {
        const [hx, hy] = v.head(b);
        for (let k = 0; k < 4; k++) star(b.x + hx + Math.cos(clock * 5 + k * (TAU / 4)) * 48, -b.y - hy - 12 + Math.sin(clock * 5 + k * (TAU / 4)) * 12, 11, 5, "#ffe14d", clock * 3, 3);
      }
    }
    for (const q of sim.things) if (q.kind !== "runner" || q.age % 1 >= 0.6) thing(q, t);

    if (sim.loser?.side === 1 && bout.final && !bout.calm && r() < 0.7)
      for (let k = 0; k < 2; k++) bits.push({ x: between(r, -sim.half, sim.half), y: 620, vx: between(r, -90, 90), vy: -120, age: 0, life: 3, size: between(r, 6, 12), col: pick(r, ["#ff5a45", "#ffd84f", "#5a9bff", "#a8f06e", "#f3a6e0"]), g: 110 });
    bits = bits.filter((b) => (b.age += dt) < b.life);
    for (const b of bits) {
      b.vy -= b.g * dt;
      b.x += b.vx * dt;
      b.y = Math.max(2, b.y + b.vy * dt);
      c.globalAlpha = Math.min(1, (1 - b.age / b.life) * 1.6);
      c.fillStyle = b.col;
      disc(c, b.x, -b.y, b.size * (1 - (b.age / b.life) * 0.5));
    }
    c.globalAlpha = 1;
    pops = pops.filter((q) => (q.age += dt) < q.life);
    for (const q of pops) if (!q.star || !q.text) burst(q);
    bubbles = bubbles.filter((b) => (b.age += real) < 1.5 + b.text.length * 0.035);
    let above = Infinity;
    for (const b of bubbles) above = bubble(b, above);

    // Banners belong to the screen, so undo the camera for them.
    c.setTransform(dpr / cam.z, 0, 0, dpr / cam.z, (-cam.tx / cam.z) * dpr, (-cam.ty / cam.z) * dpr);
    if (warn > 0) {
      warn -= real;
      shout("Stampede!", w / 2, h * (h > w ? 0.34 : 0.27), Math.min(w * 0.13, 92), Math.abs(Math.sin(warn * 9)) > 0.25 ? "#ffffff" : "#ffd84f", Math.sin(warn * 30) * 0.02);
    }
    if (banner && (banner.age += real) < banner.life) {
      if (banner.age > 0) {
        const p = clamp(banner.age / 0.16);
        const out = clamp((banner.life - banner.age) / 0.2);
        shout(banner.text, w / 2, h * (h > w ? 0.32 : 0.27), Math.min((w * 1.5) / banner.text.length, h * 0.2, 170) * (bout.calm ? 1 : (1.9 - p * 0.9) * out), "#ffd84f", -0.05);
      }
    }
  }

  /** Something to stand on, where the world is made of water or air. */
  function ground() {
    const e = sim.half + 120;
    c.strokeStyle = INK;
    c.lineJoin = "round";
    c.lineWidth = 8;
    if (bout.world === "pixel") {
      c.fillStyle = "#6b4630";
      for (const x of [-0.8, -0.27, 0.27, 0.8]) { c.beginPath(); c.rect(x * e - 14, 20, 28, 90); c.stroke(); c.fill(); }
      c.beginPath();
      c.rect(-e, -6, e * 2, 46);
      c.stroke();
      c.fillStyle = "#c98a52";
      c.fill();
      c.fillStyle = "#e3ab6c";
      c.fillRect(-e, -6, e * 2, 12);
      c.fillStyle = "#8f5c38";
      c.fillRect(-e, 28, e * 2, 12);
      for (let x = -e + 60; x < e; x += 84) c.fillRect(x, -6, 6, 46);
    } else if (bout.world === "dream") {
      c.beginPath();
      c.moveTo(-e, 2);
      c.lineTo(e, 2);
      const rock = [[0.93, 70], [0.7, 96], [0.52, 170], [0.3, 150], [0.12, 250], [-0.1, 190], [-0.34, 240], [-0.55, 130], [-0.78, 110], [-0.95, 60]];
      for (const [x, y] of rock) c.lineTo(x * e, y);
      c.closePath();
      c.stroke();
      c.fillStyle = "#7d5470";
      c.fill();
      c.fillStyle = "#99708a";
      c.beginPath();
      c.moveTo(-e, 2);
      c.lineTo(e, 2);
      for (const [x, y] of rock) c.lineTo(x * e, y * 0.5);
      c.closePath();
      c.fill();
      c.beginPath();
      c.moveTo(-e, 30);
      for (let x = -e; x < e; x += 22) { c.lineTo(x + 5, -12 - ((x * 7.3) % 7)); c.lineTo(x + 15, 0); }
      c.lineTo(e, 30);
      for (let x = e; x > -e; x -= 60) c.quadraticCurveTo(x - 30, 46, x - 60, 28);
      c.closePath();
      c.stroke();
      c.fillStyle = "#7cbf5a";
      c.fill();
    }
  }
  /** A cloud with nothing in it yet. */
  function thought(x: number, y: number, p: number) {
    c.strokeStyle = INK;
    c.lineWidth = 8;
    c.fillStyle = "#fbfaee";
    const s = 0.55 + p * 0.75;
    const puffs = [[-44, 0, 26], [-18, -20, 30], [20, -20, 30], [46, 0, 26], [16, 14, 28], [-20, 14, 28]];
    c.beginPath();
    c.moveTo(x + 14, y + 18);
    c.arc(x + 8, y + 18, 7, 0, TAU);
    for (const [a, b, q] of puffs) { c.moveTo(x + a * s + q * s, y - 46 + b * s); c.arc(x + a * s, y - 46 + b * s, q * s, 0, TAU); }
    c.stroke();
    c.fill();
    c.fillStyle = INK;
    for (let i = 0; i < 3; i++) disc(c, x + (i - 1) * 24 * s, y - 48 + Math.sin(clock * 8 - i) * 6, 6.5 * s);
  }

  function shout(text: string, x: number, y: number, size: number, col: string, tilt: number) {
    c.save();
    c.translate(x, y);
    c.rotate(tilt);
    c.font = `${size}px Itim, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineJoin = "round";
    c.strokeStyle = INK;
    c.lineWidth = size * 0.2;
    c.strokeText(text, 0, 0);
    c.fillStyle = col;
    c.fillText(text, 0, 0);
    c.restore();
  }
  function star(x: number, y: number, a: number, b: number, col: string, turn: number, lw: number, n = 5) {
    c.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const k = i % 2 ? b : a;
      c.lineTo(x + Math.cos(turn + (i * Math.PI) / n) * k, y + Math.sin(turn + (i * Math.PI) / n) * k);
    }
    c.closePath();
    c.fillStyle = col;
    c.strokeStyle = INK;
    c.lineWidth = lw;
    c.stroke();
    c.fill();
  }
  function burst(q: Pop) {
    const p = q.age / q.life;
    const grow = q.star ? lerp(0.5, 1, clamp(q.age / 0.07)) : lerp(1.5, 1, clamp(q.age / 0.1));
    // Shrinks away instead of fading: see-through outlines look like mud.
    const gone = clamp((1 - p) * 6);
    const y = -q.y - (q.star ? 0 : p * 56);
    c.save();
    c.translate(q.x, y);
    c.scale(grow * gone, grow * gone);
    if (q.star) {
      c.font = `${q.size}px Itim, sans-serif`;
      const s = q.text ? Math.max(70, c.measureText(q.text).width * 0.62) : q.size * 1.3;
      c.save();
      c.scale(1, q.text ? 0.62 : 1);
      star(0, 0, s * 1.22, s * 0.92, "#ff5a2e", q.seed, 7, 11);
      star(0, 0, s * 0.98, s * 0.78, q.text ? "#fff7dd" : "#ffe14d", q.seed + 0.2, 0.01, 11);
      c.restore();
    }
    if (q.text) shout(q.text, 0, 0, q.size, q.col, q.tilt);
    c.restore();
  }

  /** Draws one speech bubble clear of the last, and returns where its top is. */
  function bubble(b: Bubble, above: number) {
    const f = sim.f[b.side];
    const [hx, hy] = puppets[b.side].head(f);
    const bw = b.w + 36, bh = b.lines.length * 27 + 22;
    // The visible slice of the stage, in units.
    const z = cam.z * u;
    const left = (-cam.tx / cam.z - X(0)) / u + 14, right = left + w / z - 28;
    const top = (-cam.ty / cam.z - gy) / u + (h > w ? 190 : h < 480 ? 104 : 128) / z;
    // Lean apart, so two people can talk at once.
    const away = f.x >= sim.foe(f).x ? 1 : -1;
    const x = clamp(f.x + hx + away * (bw / 2 - 40), left + bw / 2, Math.max(left + bw / 2, right - bw / 2));
    const y = Math.min(Math.max(top + bh, -f.y - hy - 34), Math.max(top + bh, above - 16));
    const s = clamp(b.age / 0.1);
    c.save();
    c.translate(x, y);
    c.scale(0.6 + s * 0.4, 0.6 + s * 0.4);
    c.globalAlpha = s;
    const tip = clamp(f.x + hx - x, -bw / 2 + 24, bw / 2 - 24);
    c.beginPath();
    c.roundRect(-bw / 2, -bh, bw, bh, [20, 7, 20, 7]);
    c.moveTo(tip - 11, -1);
    c.lineTo(tip + (away > 0 ? -8 : 8), 21);
    c.lineTo(tip + 11, -1);
    c.fillStyle = "#fbfaee";
    c.strokeStyle = INK;
    c.lineJoin = "round";
    c.lineWidth = 8;
    c.stroke();
    c.fill();
    c.fillStyle = INK;
    c.font = "24px Itim, sans-serif";
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    b.lines.forEach((l, i) => c.fillText(l, 0, -bh + 31 + i * 27));
    c.restore();
    c.globalAlpha = 1;
    return y - bh;
  }

  function thing(q: Thing, t: number) {
    c.save();
    c.translate(q.x, -q.y);
    c.lineJoin = c.lineCap = "round";
    c.strokeStyle = INK;
    const both = (col: string, lw: number, path: () => void) => {
      c.beginPath();
      path();
      c.fillStyle = col;
      c.lineWidth = lw;
      c.stroke();
      c.fill();
    };
    if (q.kind === "sheep" || q.kind === "runner") {
      const d = q.vx > 0 ? -1 : 1;
      c.rotate(q.kind === "sheep" ? q.rot : Math.sin(q.age * 11) * 0.12);
      if (q.kind === "runner") c.translate(0, -34);
      c.scale(d, 1);
      const run = q.kind === "runner" || q.vx ? Math.sin(q.age * 22) : 0;
      c.lineWidth = 9;
      c.beginPath();
      for (const [x, k] of [[-20, 1], [-8, -1], [12, 1], [24, -1]]) { c.moveTo(x, 14); c.lineTo(x + run * 12 * k, 34); }
      c.stroke();
      both("#fffdf5", 10, () => { for (const [x, y, s] of [[-26, -4, 20], [-10, -20, 22], [14, -21, 22], [32, -4, 20], [18, 10, 20], [-12, 11, 20]]) { c.moveTo(x + s, y); c.arc(x, y, s, 0, TAU); } });
      c.fillStyle = "#fffdf5";
      disc(c, 2, -4, 30, 22);
      both("#4d423c", 7, () => c.ellipse(-46, -12, 14, 18, 0.35, 0, TAU));
      c.fillStyle = "#fff";
      disc(c, -49, -17, 6);
      c.fillStyle = INK;
      disc(c, -51, -16, 3);
    } else if (q.kind === "token") {
      c.scale(Math.abs(Math.cos(t * 4)) * 0.8 + 0.2, 1);
      both("#ffd84f", 9, () => c.arc(0, 0, 28, 0, TAU));
      c.strokeStyle = "#c98a1c";
      c.lineWidth = 4;
      c.beginPath();
      c.arc(0, 0, 20, 0, TAU);
      c.stroke();
      c.fillStyle = "#8a5a0c";
      c.font = "32px Itim, sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText("T", 0, 2);
    } else if (q.kind === "sign") {
      c.rotate(q.rot);
      both("#8a6a4a", 9, () => c.rect(-6, -20, 12, 84));
      both("#ff4d3a", 9, () => { for (let i = 0; i < 8; i++) c.lineTo(Math.cos(((i + 0.5) * TAU) / 8) * 64, -44 + Math.sin(((i + 0.5) * TAU) / 8) * 64); c.closePath(); });
      c.fillStyle = "#ffffff";
      c.font = "54px Itim, sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText("429", 0, -41);
    } else if (q.kind === "pizza") {
      c.rotate(q.rot);
      both("#e0a040", 8, () => { c.moveTo(-34, 26); c.lineTo(40, 0); c.lineTo(-34, -26); c.closePath(); });
      c.fillStyle = "#ffdf6b";
      c.beginPath(); c.moveTo(-22, 18); c.lineTo(34, 0); c.lineTo(-22, -18); c.closePath(); c.fill();
      c.fillStyle = "#d8432e";
      disc(c, -10, 7, 6); disc(c, -8, -9, 6); disc(c, 10, 0, 5);
      // The secret ingredient.
      c.fillStyle = "#ffffff";
      c.beginPath(); c.roundRect(-20, -5, 40, 9, 5); c.fill();
      disc(c, -16, 14, 5, 9);
    } else if (q.kind === "twin") {
      c.rotate(Math.sin(q.age * 20) * 0.25);
      both("#b783f5", 9, () => spark(c, 68, 0.36));
      c.fillStyle = "#fff"; disc(c, -9, -4, 11); disc(c, 15, -4, 11);
      c.fillStyle = INK; disc(c, -5 * Math.sign(-q.vx || 1), -3, 5); disc(c, 15 + 4 * Math.sign(q.vx), -3, 5);
      c.lineWidth = 5; c.beginPath(); c.moveTo(-20, -20); c.lineTo(-2, -13); c.moveTo(27, -20); c.lineTo(9, -13); c.stroke();
      c.fillStyle = "#5b1a18"; disc(c, 3, 19, 8, 9);
    } else if (q.kind === "cria") {
      c.scale(q.vx > 0 ? 1 : -1, 1);
      const k = Math.sin(q.age * 26) * 9;
      c.lineWidth = 9;
      c.beginPath(); c.moveTo(-14, 12); c.lineTo(-14 + k, 34); c.moveTo(12, 12); c.lineTo(12 - k, 34); c.stroke();
      both("#fbeed3", 9, () => { for (const [x, y, z] of [[-16, 0, 15], [0, -8, 17], [14, 0, 15], [0, 8, 15]]) { c.moveTo(x + z, y); c.arc(x, y, z, 0, TAU); } });
      both("#fbeed3", 9, () => c.roundRect(10, -46, 15, 46, 7));
      both("#e2b878", 7, () => { c.ellipse(24, -48, 18, 11, 0, 0, TAU); c.moveTo(16, -56); c.lineTo(12, -74); c.lineTo(22, -58); });
      c.fillStyle = "#fbeed3"; c.fillRect(2, -20, 20, 26);
      c.fillStyle = INK; disc(c, 25, -51, 3.4);
    } else if (q.kind === "spit") {
      const d = Math.sign(q.vx);
      both("#b9e36b", 7, () => { c.arc(0, 0, 13, 0, TAU); c.moveTo(-d * 8, -9); c.lineTo(-d * 34, -2); c.lineTo(-d * 8, 9); });
      c.fillStyle = "#e6ffb5"; disc(c, d * 4, -4, 4);
    } else if (q.kind === "gust") {
      for (let i = 0; i < 6; i++) {
        const p = i / 5;
        both(i % 2 ? "#a5e9f7" : "#6fd3ea", 6, () => c.ellipse(Math.sin(t * 14 - i) * 9, 66 - p * 150, 16 + p * 44, 11 + p * 5, 0, 0, TAU));
      }
    } else {
      both(q.fake ? "#e6e9f2" : "#ffffff", 8, () => c.roundRect(-32, -21, 64, 42, 8));
      c.fillStyle = "#2d59c9";
      c.font = "34px Itim, sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(`[${Math.floor(q.age) || 1}]`, 0, 3);
    }
    c.restore();
  }

  return {
    resize(nw, nh, nd) {
      w = nw; h = nh; dpr = nd;
      view.width = Math.round(w * dpr);
      view.height = Math.round(h * dpr);
      const half = layout();
      if (sim) sim.half = half;
    },
    restart,
    frame,
    down(x) {
      if (sim.on) bout.toss({ x: ((x - cam.tx) / cam.z - X(0)) / u });
    },
    move() {}, up() {},
    key(code, down) {
      if (code === "Space" && down && sim.on) bout.toss({ side: 1 });
    },
    stop() {
      env.canvas.style.transform = "";
      view.remove();
    },
  };
};
