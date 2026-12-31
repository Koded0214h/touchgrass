import { Grass } from "./grass";
import { Butterfly, bird, clump, cumulus, strokes, treeline } from "./paint";
import { type Sky, behind, darken, fireflies, heavens } from "./sky";
import type { SceneFactory, Spot } from "./types";
import { type Ctx, Ripples, TAU, between, clamp, disc, fade, glow, layer, lerp, noise, pick, rng, tinted, vgrad, wind } from "./util";

const LEAF = ["#1f5230", "#2c6b36", "#3f8740", "#5fa548", "#8cc457", "#bddf73"];
const WARM = "#ffcfa8";
const SKY: [string, string, string][] = [["#2f86cf", "#5b8cc4", "#0a1233"], ["#6bb6e6", "#e9c3b4", "#1a2b5e"], ["#d5f0f1", "#ffdf9c", "#47609c"]];
const FOREST = ["#1f5a40", "#2b6d47", "#3d8450", "#589b57", "#7fb765"];

/** Painted countryside: a summer afternoon, a big tree, and somebody already asleep under it. */
export const createCountryside: SceneFactory = (env) => {
  const c = env.canvas.getContext("2d")!;
  const r = rng(5);
  let w = 0, h = 0, dpr = 1, u = 1;
  let wide = true;
  let land: HTMLCanvasElement, bank: HTMLCanvasElement, warmBank: HTMLCanvasElement;
  let clouds: { cv: HTMLCanvasElement; warm: HTMLCanvasElement; w: number; h: number; x: number; y: number; v: number }[] = [];
  let leaves: { cv: HTMLCanvasElement; size: number; x: number; y: number; k: number; depth: number }[] = [];
  let grass: Grass;
  let flowers: { x: number; y: number; h: number; col: string; pop: number; k: number }[] = [];
  let sheep: { x: number; y: number; s: number; hop: number; dir: number; ph: number }[] = [];
  let fall: { x: number; y: number; ph: number; s: number; col: string }[] = [];
  let flies: Butterfly[] = [];
  let mouse: { x: number; y: number } | null = null;
  let last = 0, dark = false;
  const water = new Ripples();
  const tree = { x: 0, y: 0, s: 1 };
  const sleeper = { wake: 0 };
  const cat = { act: 0 };
  const frog = { jump: 0, gone: 0 };

  const hz = () => h * 0.56;
  const midY = (x: number) => hz() + h * 0.045 + Math.sin((x / w) * 4.2 + 0.6) * h * 0.022 + (noise(x * 0.004 + 9) - 0.5) * h * 0.03;
  const nearY = (x: number) => {
    const q = x / w;
    const knoll = Math.exp(-Math.pow((q - tree.x / w) / (wide ? 0.27 : 0.5), 2)) * h * 0.1;
    return h * 0.785 - knoll + Math.sin(q * 5) * h * 0.008;
  };
  // The stream: centre line and half-width by depth 0 (far) to 1 (near).
  const stream = (p: number): [number, number, number] => {
    const y = lerp(midY(w * 0.36) - 1, h * 1.02, p);
    const cx = w * ((wide ? 0.3 : 0.32) + Math.sin(p * 5.2 + 0.5) * 0.075 * (0.35 + p) - p * (wide ? 0.05 : 0.08));
    return [cx, y, lerp(2.5, Math.max(w * 0.085, 60), Math.pow(p, 1.6))];
  };
  const onStream = (x: number, y: number) => {
    const top = midY(w * 0.36);
    const p = clamp((y - top) / (h * 1.02 - top));
    const [cx, , hw] = stream(p);
    return p > 0.12 && Math.abs(x - cx) < hw;
  };
  const rock = () => {
    const [x, y, hw] = stream(0.56);
    return { x: x + hw + 16 * u, y: y + 4 * u };
  };

  function streamPath(k: Ctx, grow = 0) {
    k.beginPath();
    for (let i = 0; i <= 40; i++) {
      const [x, y, hw] = stream(i / 40);
      k.lineTo(x - hw - grow * (0.2 + i / 40), y);
    }
    for (let i = 40; i >= 0; i--) {
      const [x, y, hw] = stream(i / 40);
      k.lineTo(x + hw + grow * (0.2 + i / 40), y);
    }
    k.closePath();
  }

  function resize(nw: number, nh: number, nd: number) {
    w = nw; h = nh; dpr = nd;
    wide = w / h > 0.95;
    u = clamp(Math.min(w / 1300, h / 850), 0.62, 1.7);
    const s = rng(40);
    tree.x = w * (wide ? 0.74 : 0.7);
    tree.s = clamp(h * (wide ? 0.62 : 0.46), 260, 760);
    tree.y = nearY(tree.x) + h * 0.018;

    // Towering cloud bank behind the hills.
    const cc = { light: "#ffffff", mid: "#eef6fa", shade: "#a9c9de" };
    const b = layer(w, h, dpr);
    const big = cumulus(s, Math.max(w * 0.62, 420), h * 0.34, dpr, cc, false);
    b.c.drawImage(big.cv, -w * 0.12, hz() - h * 0.36, big.w, big.h);
    const big2 = cumulus(s, Math.max(w * 0.5, 320), h * 0.19, dpr, cc, false);
    b.c.drawImage(big2.cv, w * 0.55, hz() - h * 0.19, big2.w, big2.h);
    bank = b.cv;
    warmBank = tinted(bank, WARM);
    clouds = [[0.1, 0.05, 0.3, 5], [0.55, 0.12, 0.22, 8], [0.85, 0.02, 0.36, 6.5], [0.36, 0.22, 0.14, 11]].map(([x, y, size, v]) => {
      const cw = Math.max(w, 700) * size;
      const puff = cumulus(s, cw, cw * 0.32, dpr, cc);
      return { ...puff, warm: tinted(puff.cv, WARM), x: x * w, y: y * h, v };
    });

    // Everything that doesn't move is painted once.
    const l = layer(w, h, dpr);
    const k = l.c;
    const shape = (fn: (x: number) => number, fill: string | CanvasGradient) => {
      k.beginPath();
      k.moveTo(0, h);
      for (let x = 0; x <= w + 6; x += 6) k.lineTo(x, fn(x));
      k.lineTo(w, h);
      k.fillStyle = fill;
      k.fill();
    };
    const f = 1000 / Math.max(w, 600);
    const m1 = (x: number) => hz() - h * 0.035 - noise(x * 0.0042 * f + 2) * h * 0.13 + noise(x * 0.02 * f) * h * 0.012;
    shape(m1, vgrad(k, hz() - h * 0.15, hz() + h * 0.02, [[0, "#6fa7c4"], [1, "#b4d9dc"]]));
    const m2 = (x: number) => hz() + h * 0.005 - noise(x * 0.006 * f + 30) * h * 0.085 + noise(x * 0.03 * f) * h * 0.008;
    shape(m2, vgrad(k, hz() - h * 0.08, hz() + h * 0.04, [[0, "#4f9390"], [1, "#96c9ae"]]));
    const m3 = (x: number) => hz() + h * 0.028 - noise(x * 0.005 * f + 71) * h * 0.05;
    treeline(k, s, w, m3, h * 0.021, FOREST, 1.5, dpr);
    shape((x) => m3(x) + h * 0.006, vgrad(k, hz(), hz() + h * 0.08, [[0, "#3f8a50"], [1, "#6cae58"]]));
    shape(midY, vgrad(k, hz() + h * 0.02, h * 0.8, [[0, "#a7d765"], [0.35, "#84c252"], [1, "#4f9a42"]]));
    // Field patches and brushwork.
    k.save();
    k.beginPath();
    k.moveTo(0, h);
    for (let x = 0; x <= w; x += 6) k.lineTo(x, midY(x));
    k.lineTo(w, h);
    k.clip();
    for (let i = 0; i < 9; i++) {
      const y = hz() + h * (0.05 + i * 0.026);
      k.fillStyle = fade(i % 2 ? "#c9e676" : "#5fa748", 0.3);
      disc(k, w * s(), y, w * between(s, 0.12, 0.3), h * 0.011, between(s, -0.05, 0.05));
    }
    strokes(k, s, 900, () => { const x = s() * w; return [x, lerp(midY(x), h * 0.86, Math.pow(s(), 0.8))]; }, 9 * u, ["#d6ee86", "#9fd35d", "#4b9340", "#3d8340"], 0.5);
    k.restore();

    // Farmhouse on the far slope.
    const hx = w * (wide ? 0.47 : 0.6), hy = midY(hx) + h * 0.012, hs = 34 * u;
    k.fillStyle = fade("#2d6b38", 0.45);
    disc(k, hx + hs * 0.5, hy + 2, hs * 1.5, hs * 0.2);
    k.fillStyle = "#fbf3dd";
    k.fillRect(hx - hs * 0.7, hy - hs * 0.7, hs * 1.5, hs * 0.72);
    k.fillStyle = "#dccfb4";
    k.fillRect(hx + hs * 0.8, hy - hs * 0.7, hs * 0.5, hs * 0.72);
    k.fillStyle = "#c8553d";
    k.beginPath();
    k.moveTo(hx - hs * 0.9, hy - hs * 0.62); k.lineTo(hx - hs * 0.55, hy - hs * 1.25);
    k.lineTo(hx + hs * 0.75, hy - hs * 1.25); k.lineTo(hx + hs * 0.95, hy - hs * 0.62);
    k.fill();
    k.fillStyle = "#a33f31";
    k.beginPath();
    k.moveTo(hx + hs * 0.95, hy - hs * 0.62); k.lineTo(hx + hs * 0.75, hy - hs * 1.25); k.lineTo(hx + hs * 1.42, hy - hs * 0.62);
    k.fill();
    k.fillStyle = "#5b7f8c";
    k.fillRect(hx - hs * 0.4, hy - hs * 0.45, hs * 0.26, hs * 0.24);
    k.fillRect(hx + hs * 0.35, hy - hs * 0.45, hs * 0.26, hs * 0.24);
    k.fillStyle = "#7a5238";
    k.fillRect(hx, hy - hs * 0.45, hs * 0.22, hs * 0.47);
    for (const [dx, q] of [[-1.7, 1.1], [-2.5, 0.8], [2.1, 1.3], [2.9, 0.9]]) {
      const cl = clump(s, hs * 0.62 * q, dpr, FOREST);
      k.drawImage(cl.cv, hx + dx * hs - cl.size / 2, hy - cl.size * 0.72, cl.size, cl.size);
    }

    // Stream bed, then water.
    streamPath(k, 10 * u);
    k.fillStyle = vgrad(k, hz(), h, [[0, "#7a9c56"], [1, "#4d6f3d"]]);
    k.fill();
    streamPath(k);
    k.fillStyle = vgrad(k, hz() + h * 0.07, h, [[0, "#d9f0ee"], [0.25, "#8cc9da"], [0.7, "#4a9fc0"], [1, "#2f7fa3"]]);
    k.fill();
    for (let i = 0; i < 46; i++) {
      const p = 0.12 + s() * 0.86, side = s() < 0.5 ? -1 : 1;
      const [x, y, hw] = stream(p);
      const q = lerp(2, 13, p) * between(s, 0.6, 1.4) * u;
      const sx = x + side * (hw + q * 0.3);
      k.fillStyle = "#69786f"; disc(k, sx, y, q, q * 0.62);
      k.fillStyle = "#a9b7a4"; disc(k, sx - q * 0.15, y - q * 0.2, q * 0.72, q * 0.36);
    }
    const rk = rock();
    k.fillStyle = "#5e6d66"; disc(k, rk.x, rk.y, 30 * u, 15 * u);
    k.fillStyle = "#93a394"; disc(k, rk.x - 3 * u, rk.y - 5 * u, 25 * u, 10 * u);

    // The knoll with the tree: painted right of the stream only.
    k.save();
    k.beginPath();
    k.moveTo(w, h);
    k.lineTo(w, 0);
    for (let i = 0; i <= 40; i++) { const [x, y, hw] = stream(i / 40); k.lineTo(x + hw + 12 * u * (0.2 + i / 40), i === 0 ? 0 : y); }
    k.lineTo(stream(1)[0], h);
    k.clip();
    k.beginPath();
    k.moveTo(0, h);
    for (let x = 0; x <= w + 6; x += 6) k.lineTo(x, nearY(x) + smoothEdge(x));
    k.lineTo(w, h);
    k.fillStyle = vgrad(k, h * 0.68, h, [[0, "#93cb55"], [0.4, "#62a946"], [1, "#2f7238"]]);
    k.fill();
    strokes(k, s, 1000, () => { const x = s() * w; return [x, lerp(nearY(x) + smoothEdge(x) + 8, h, s())]; }, 13 * u, ["#bfe56c", "#86c550", "#3f8a3f", "#2f7238"], 0.55);
    // Shade under the canopy.
    for (let i = 0; i < 60; i++) {
      k.fillStyle = fade("#1d5636", 0.085);
      disc(k, tree.x + between(s, -0.42, 0.34) * tree.s, tree.y + between(s, 0, 0.07) * tree.s, tree.s * between(s, 0.08, 0.2), tree.s * between(s, 0.015, 0.04));
    }
    k.restore();
    trunk(k);
    land = l.cv;

    // Canopy: clumps that each catch the wind on their own.
    leaves = [];
    const sprites = Array.from({ length: 9 }, () => clump(s, tree.s * 0.13, dpr, LEAF));
    const shady = Array.from({ length: 6 }, () => clump(s, tree.s * 0.13, dpr, ["#1b4a2d", "#265f34", "#35783b", "#4b9042", "#69aa49"]));
    const dark = Array.from({ length: 4 }, () => clump(s, tree.s * 0.14, dpr, ["#173f2a", "#1f5230", "#2c6b36", "#3a7d3c"]));
    const spots: [number, number, number, boolean][] = [];
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * TAU + s(), d = Math.sqrt(s());
      spots.push([Math.cos(a) * d * 0.4, -0.67 + Math.sin(a) * d * 0.21, between(s, 0.95, 1.3), true]);
    }
    const lit: typeof spots = [];
    for (let i = 0; i < 40; i++) {
      // Golden-angle spacing keeps the clumps even without looking placed.
      const a = i * 2.39996, d = Math.sqrt((i + 0.5) / 40);
      lit.push([Math.cos(a) * d * 0.45 + between(s, -0.02, 0.02), -0.7 + Math.sin(a) * d * 0.25 + between(s, -0.02, 0.02), between(s, 0.62, 1.05), false]);
    }
    for (const [lx, ly] of [[-0.45, -0.5], [-0.36, -0.44], [0.43, -0.5], [0.34, -0.45], [-0.52, -0.58]]) lit.push([lx, ly, 0.72, false]);
    lit.sort((p, q) => p[1] - q[1]);
    [...spots, ...lit].forEach(([x, y, q, back], i, all) => {
      // Low and right-hand clumps sit in the tree's own shade.
      const shade = (y + 0.7) * 2.2 + x * 0.9 + (s() - 0.5) * 0.55;
      const sp = pick(s, back ? dark : shade > 0.12 ? shady : sprites);
      leaves.push({ cv: sp.cv, size: sp.size * q, x: tree.x + x * tree.s, y: tree.y + y * tree.s, k: s() * 10, depth: i / all.length });
    });

    const rowH = clamp(h * 0.085, 44, 96);
    const gap = clamp(w / 380, 2.8, 4.4);
    grass = new Grass(
      [
        { y: (x) => h * 0.905 + Math.sin(x * 0.008) * 6, height: rowH * 0.8, gap, width: 5, tones: [["#3b8340", "#b6e067"], ["#33783c", "#94ce55"], ["#2f7238", "#7dbd4c"]] },
        { y: (x) => h * 0.965 + Math.sin(x * 0.006 + 1) * 6, height: rowH * 1.05, gap: gap * 1.25, width: 6.5, tones: [["#256336", "#86c64f"], ["#1f5832", "#6cb046"], ["#2b6d3a", "#a3d75c"]] },
        { y: () => h * 1.03, height: rowH * 1.25, gap: gap * 1.9, width: 8.5, tones: [["#174a2c", "#4f9a42"], ["#133f27", "#3b8340"]] },
      ],
      w, s,
    );
    const cols = ["#fff8ea", "#ffd84f", "#f28a8a", "#fff8ea", "#c79be0"];
    const n = Math.round(clamp(w / 42, 11, 36));
    flowers = Array.from({ length: n }, () => {
      const x = s() * w;
      return { x, y: h * between(s, 0.9, 0.985), h: rowH * between(s, 0.75, 1.35), col: pick(s, cols), pop: 0, k: s() * 9 };
    });
    sheep = [[0.55, 0.055, 1], [0.6, 0.075, 1.15], [0.12, 0.06, 0.95], [0.08, 0.1, 1.25]].map(([x, dy, q], i) => ({
      x: x * w, y: midY(x * w) + dy * h, s: 13 * u * q, hop: 0, dir: i % 2 ? 1 : -1, ph: i * 2.3,
    }));
    fall = Array.from({ length: 9 }, () => ({ x: tree.x + between(s, -0.4, 0.4) * tree.s, y: s() * h, ph: s() * 9, s: between(s, 3.4, 6) * u, col: pick(s, ["#8cc457", "#bddf73", "#e0c95a"]) }));
    flies = ["#fff3c9", "#ffb347", "#a9d5f2"].map((col, i) => new Butterfly(r, () => [w * 0.05, h * 0.68, w * 0.95, h * 0.9], col, (7 + i) * Math.max(u, 0.9)));
  }
  const smoothEdge = (x: number) => clamp((w * 0.42 - x) / (w * 0.2)) * h * 0.1;

  function trunk(k: Ctx) {
    const { x, y, s } = tree;
    k.fillStyle = k.createLinearGradient(x - s * 0.06, 0, x + s * 0.07, 0);
    (k.fillStyle as CanvasGradient).addColorStop(0, "#8f6b47");
    (k.fillStyle as CanvasGradient).addColorStop(0.45, "#6b4c34");
    (k.fillStyle as CanvasGradient).addColorStop(1, "#432f25");
    k.beginPath();
    k.moveTo(x - s * 0.12, y + s * 0.012);
    k.bezierCurveTo(x - s * 0.05, y - s * 0.02, x - s * 0.045, y - s * 0.2, x - s * 0.05, y - s * 0.34);
    k.lineTo(x - s * 0.2, y - s * 0.55); k.lineTo(x - s * 0.17, y - s * 0.56);
    k.lineTo(x - s * 0.02, y - s * 0.42); k.lineTo(x - s * 0.01, y - s * 0.62); k.lineTo(x + s * 0.03, y - s * 0.62);
    k.lineTo(x + s * 0.035, y - s * 0.42); k.lineTo(x + s * 0.2, y - s * 0.56); k.lineTo(x + s * 0.22, y - s * 0.54);
    k.lineTo(x + s * 0.055, y - s * 0.32);
    k.bezierCurveTo(x + s * 0.045, y - s * 0.18, x + s * 0.05, y - s * 0.02, x + s * 0.13, y + s * 0.012);
    k.quadraticCurveTo(x + s * 0.03, y - s * 0.005, x, y + s * 0.02);
    k.quadraticCurveTo(x - s * 0.04, y - s * 0.004, x - s * 0.12, y + s * 0.012);
    k.fill();
    const q = rng(3);
    for (let i = 0; i < 46; i++) {
      const ty = y - q() * s * 0.4;
      const tx = x + between(q, -0.045, 0.045) * s;
      k.strokeStyle = fade(q() < 0.5 ? "#a98259" : "#35251e", 0.4);
      k.lineWidth = between(q, 0.8, 2.2);
      k.beginPath();
      k.moveTo(tx, ty);
      k.quadraticCurveTo(tx + between(q, -4, 4), ty - 10, tx + between(q, -3, 3), ty - between(q, 12, 34));
      k.stroke();
    }
  }

  /** Someone asleep against the trunk, straw hat tipped over their eyes. */
  function person(t: number, dt: number) {
    sleeper.wake = Math.max(0, sleeper.wake - dt);
    const s = tree.s * 0.0021;
    const up = clamp(Math.min(sleeper.wake, 3.4 - sleeper.wake) * 3);
    const br = Math.sin(t * 1.5) * 0.9;
    c.save();
    c.translate(tree.x - tree.s * 0.085, tree.y + tree.s * 0.012);
    c.scale(s, s);
    c.lineCap = "round";
    c.lineJoin = "round";
    c.fillStyle = fade("#174a2c", 0.35);
    disc(c, -30, 3, 62, 8);
    const limb = (col: string, lw: number, ...p: number[]) => {
      c.strokeStyle = col;
      c.lineWidth = lw;
      c.beginPath();
      c.moveTo(p[0], p[1]);
      c.quadraticCurveTo(p[2], p[3], p[4], p[5]);
      c.stroke();
    };
    limb("#2f4d6b", 13, -4, -7, -30, -14, -50, -3);
    limb("#f0c7a0", 7, -52, -3, -62, -2, -70, -2);
    limb("#3d6183", 14, 0, -6, -24, -42, -44, -4);
    limb("#f0c7a0", 7, -44, -4, -48, -1, -52, 1);
    c.fillStyle = "#fff"; disc(c, -56, -1, 8, 5, -0.4);
    c.fillStyle = "#e8e2d2"; disc(c, -76, -4, 5, 8, 0.2);
    // Shirt, breathing.
    c.fillStyle = "#f6f1df";
    c.beginPath();
    c.moveTo(-12, 0); c.quadraticCurveTo(-20 - br, -30, -7, -52); c.lineTo(12, -54); c.quadraticCurveTo(22, -24, 16, 0);
    c.fill();
    c.fillStyle = "#e2d8bd";
    c.beginPath();
    c.moveTo(6, 0); c.quadraticCurveTo(12, -28, 8, -53); c.lineTo(12, -54); c.quadraticCurveTo(22, -24, 16, 0);
    c.fill();
    limb("#f6f1df", 10, 6, -46, 18, -26, -2, -20);
    limb("#f0c7a0", 7, -2, -20, -10, -18, -17, -20 - br * 0.6);
    // Head.
    c.save();
    c.translate(-1, -56);
    c.rotate(-0.16 + up * 0.14 + br * 0.008);
    c.fillStyle = "#4a3126"; disc(c, 3, -13, 15, 15);
    c.fillStyle = "#f6d2ae"; disc(c, -3, -10, 12.5, 13);
    c.fillStyle = "#4a3126";
    c.beginPath(); c.ellipse(0, -18, 14, 9, 0.15, Math.PI, TAU); c.fill();
    c.fillStyle = fade("#ee8f7a", 0.6); disc(c, -9, -5, 3.2, 2);
    c.strokeStyle = "#3a261d"; c.lineWidth = 1.7;
    if (up > 0.5) { c.fillStyle = "#3a261d"; disc(c, -9, -11, 1.5, 2.2); disc(c, -1, -11, 1.5, 2.2); }
    c.beginPath(); c.arc(-6, -4, up > 0.5 ? 3 : 2, 0.3, Math.PI - 0.3); c.stroke();
    // Hat.
    c.translate(-4, -15 - up * 13);
    c.rotate(-0.24 - up * 0.3);
    c.fillStyle = "#d9b25c"; disc(c, 0, 1.5, 27, 6.8);
    c.fillStyle = "#f1d27c"; disc(c, 0, 0, 27, 6.2);
    c.beginPath(); c.ellipse(1, -1, 14, 14, 0, Math.PI, TAU); c.fill();
    c.fillStyle = "#c8553d"; c.fillRect(-13, -5, 28, 4.4);
    c.restore();
    // The laptop, shut.
    c.save();
    c.translate(38, 1);
    c.fillStyle = "#5e6b74"; c.fillRect(-2, -5, 34, 3);
    c.fillStyle = "#c4ced2"; c.fillRect(-2, -8, 34, 3.4);
    c.restore();
    c.restore();
    if (sleeper.wake <= 0) {
      c.fillStyle = "#f7fbe9";
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.22 + i / 3) % 1;
        c.globalAlpha = Math.sin(p * Math.PI) * 0.85;
        c.font = `${(9 + p * 13) * s * 1.1}px Itim, sans-serif`;
        c.fillText("z", tree.x - tree.s * 0.13 - p * 34 * s + Math.sin(p * 7) * 6, tree.y - (88 + p * 62) * s);
      }
      c.globalAlpha = 1;
    }
  }

  function drawCat(t: number, dt: number) {
    cat.act = Math.max(0, cat.act - dt);
    const s = tree.s * 0.0019;
    const a = clamp(Math.min(cat.act, 2.6 - cat.act) * 3);
    c.save();
    c.translate(tree.x + tree.s * 0.2, tree.y + tree.s * 0.03);
    c.scale(s, s);
    c.fillStyle = fade("#174a2c", 0.35); disc(c, 0, 3, 34, 6);
    c.strokeStyle = "#e39a4c"; c.lineWidth = 7; c.lineCap = "round";
    const sw = Math.sin(t * 1.7) * 9 + a * Math.sin(t * 14) * 6;
    c.beginPath(); c.moveTo(24, -5); c.quadraticCurveTo(46, -2, 44 + sw * 0.5, -20 - Math.abs(sw)); c.stroke();
    c.fillStyle = "#eda75a"; disc(c, 4, -10 - a * 3, 27, 13 + Math.sin(t * 2) * 0.5 + a * 3);
    c.fillStyle = "#cf8138";
    for (const d of [-4, 6, 16]) disc(c, d, -19 - a * 5, 2.4, 5, 0.25);
    c.fillStyle = "#fff3dd"; disc(c, -16, -3, 9, 4);
    c.translate(-22, -17 - a * 7);
    c.fillStyle = "#eda75a"; disc(c, 0, 0, 13, 11);
    const ear = Math.sin(t * 0.9) > 0.94 ? 3 : 0;
    c.beginPath(); c.moveTo(-11, -4); c.lineTo(-10 - ear, -19); c.lineTo(-1, -9); c.fill();
    c.beginPath(); c.moveTo(11, -4); c.lineTo(10, -19); c.lineTo(1, -9); c.fill();
    c.fillStyle = "#fff3dd"; disc(c, -1, 4, 6, 4.4);
    c.strokeStyle = "#4a2d1c"; c.lineWidth = 1.6;
    if (a > 0.4) { c.fillStyle = "#355c33"; disc(c, -5, -2, 2, 2.6); disc(c, 5, -2, 2, 2.6); }
    else for (const d of [-5, 5]) { c.beginPath(); c.arc(d, -3, 2.6, 0.2, Math.PI - 0.2); c.stroke(); }
    c.fillStyle = "#d86a5c"; disc(c, 0, 2, 1.6, 1.1);
    c.restore();
  }

  function drawFrog(t: number, dt: number) {
    const k = rock();
    if (frog.gone > 0) {
      frog.gone -= dt;
      return;
    }
    let x = k.x, y = k.y - 14 * u, rot = 0, st = 1;
    if (frog.jump > 0) {
      frog.jump = Math.max(0, frog.jump - dt * 1.5);
      const p = 1 - frog.jump;
      const [sx, sy] = stream(0.6);
      x = lerp(k.x, sx, p);
      y = lerp(k.y - 14 * u, sy, p) - Math.sin(p * Math.PI) * 70 * u;
      rot = -0.5 + p;
      st = 1.2;
      if (frog.jump === 0) {
        water.add(sx, sy, 1.3);
        env.sound("plop");
        frog.gone = 5;
      }
    }
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.scale(-u * 1.15, u * 1.15);
    c.fillStyle = "#3f8f3c"; disc(c, -9, 3, 8, 5, -0.4);
    c.fillStyle = "#62b548"; disc(c, 0, 0, 12 * st, 9);
    c.fillStyle = "#dcedb0"; disc(c, 4, 4, 8, 4.6);
    c.fillStyle = "#62b548"; disc(c, 3, -8, 4, 4.4); disc(c, 10, -7, 4, 4.4);
    const blink = Math.sin(t * 0.8) > 0.985;
    c.fillStyle = "#1d2a1a";
    if (!blink) { disc(c, 4, -9, 1.9, 2.3); disc(c, 11, -8, 1.9, 2.3); }
    c.fillStyle = "#3f8f3c"; disc(c, 7, 8, 5, 2.2);
    c.restore();
  }

  function frame(t: number, dt: number, sky: Sky) {
    if (!grass) return;
    last = t;
    dark = sky.night > 0.5;
    const light = sky.warm;
    const px = mouse ? mouse.x / w - 0.5 : 0;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    // Cloud, then the same cloud in evening light fading in over it.
    const cloud = (cool: HTMLCanvasElement, warm: HTMLCanvasElement, x: number, y: number, cw: number, ch: number) => {
      // Thinner after dark, so the moon gets a look in.
      const thick = cool === bank ? 1 : 1 - sky.night * 0.55;
      c.globalAlpha = thick;
      c.drawImage(cool, x, y, cw, ch);
      c.globalAlpha = light * thick;
      if (light > 0.02) c.drawImage(warm, x, y, cw, ch);
      c.globalAlpha = 1;
    };
    cloud(bank, warmBank, -px * 10 + Math.sin(t * 0.02) * 8, 0, w, h);
    for (const cl of clouds) {
      cl.x += cl.v * dt;
      if (cl.x > w + 40) cl.x = -cl.w - 40;
      cloud(cl.cv, cl.warm, cl.x - px * cl.v * 2.4, cl.y, cl.w, cl.h);
    }
    c.strokeStyle = "#f7fbff"; c.lineWidth = 2 * u; c.lineCap = "round";
    if (!dark) for (let i = 0; i < 6; i++) {
      const x = w + 200 - ((t * 22 + i * 31) % (w + 700));
      bird(c, x, h * 0.34 + Math.abs(i - 2) * 11 + Math.sin(t * 0.6 + i) * 7, 9 * u, Math.sin(t * 6 + i));
    }
    c.drawImage(land, 0, 0, w, h);

    // Cloud shadows sliding over the fields.
    c.save();
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x <= w + 12; x += 12) c.lineTo(x, midY(x));
    c.lineTo(w, h);
    c.clip();
    for (let i = 0; i < 3; i++) {
      const cx = ((t * 17 + i * w * 0.62) % (w * 1.9)) - w * 0.4;
      const cy = hz() + h * (0.07 + i * 0.065);
      c.save();
      c.translate(cx, cy);
      c.scale(1, 0.17);
      glow(c, 0, 0, w * 0.26, "#1c5a4a", 0.4 * (1 - sky.night));
      c.restore();
    }
    c.restore();

    // Water glints.
    c.save();
    streamPath(c);
    c.clip();
    for (let i = 0; i < 46; i++) {
      const p = (i / 46 + t * (0.014 + (i % 5) * 0.003)) % 1;
      const [x, y, hw] = stream(p);
      const ph = Math.sin(t * 1.7 + i * 2.1);
      c.fillStyle = fade("#ffffff", (0.24 + ph * 0.18) * Math.sin(p * Math.PI));
      disc(c, x + Math.sin(i * 37.7) * hw * 0.8, y, hw * (0.12 + (i % 4) * 0.06), 0.8 + p * 1.6);
    }
    water.draw(c, dt, "#ffffff");
    c.restore();

    for (const s of sheep) {
      s.hop = Math.max(0, s.hop - dt * 1.7);
      const graze = Math.sin(t * 0.5 + s.ph) > 0.2;
      if (!graze && s.hop === 0) s.x += s.dir * dt * 2.4;
      if (Math.sin(t * 0.11 + s.ph) * s.dir < -0.6) s.dir *= -1;
      const y = s.y - Math.abs(Math.sin(s.hop * Math.PI * 2)) * 16 * u, q = s.s;
      c.fillStyle = fade("#2b6d3a", 0.4); disc(c, s.x, s.y + q * 0.62, q * 1.1, q * 0.2);
      c.fillStyle = "#4d423c";
      for (const d of [-0.5, -0.25, 0.3, 0.55]) c.fillRect(s.x + d * q, y + q * 0.2, q * 0.13, q * 0.5);
      c.fillStyle = "#dfe3dc"; disc(c, s.x, y, q, q * 0.62);
      c.fillStyle = "#fffdf5";
      for (const [a, b] of [[-0.6, -0.15], [-0.2, -0.38], [0.25, -0.36], [0.6, -0.1], [0, 0]]) disc(c, s.x + a * q, y + b * q, q * 0.44, q * 0.36);
      c.fillStyle = "#4d423c"; disc(c, s.x + s.dir * q * 1.05, y + (graze ? q * 0.35 : -q * 0.25), q * 0.28, q * 0.36, s.dir * 0.4);
    }

    drawFrog(t, dt);
    person(t, dt);
    drawCat(t, dt);
    const wd = wind(tree.x, t);
    for (const l of leaves) {
      const sway = (Math.sin(t * 1.25 + l.k) * 2.6 + Math.sin(t * 2.7 + l.k * 3) * 1.1) * (0.4 + wd) + wd * 9;
      const lift = Math.cos(t * 1.1 + l.k * 2) * 1.5;
      c.drawImage(l.cv, l.x - l.size / 2 + sway * u - px * 4 * l.depth, l.y - l.size / 2 + lift * u, l.size, l.size);
    }

    for (const f of fall) {
      f.y += dt * (16 + f.s * 2.4);
      f.x += dt * (12 + Math.sin(t * 1.3 + f.ph) * 26);
      if (f.y > h * 0.93) { f.y = tree.y - tree.s * 0.62; f.x = tree.x + Math.sin(f.ph + t) * tree.s * 0.4; }
      if (f.y < tree.y - tree.s * 0.6) continue;
      c.fillStyle = f.col;
      disc(c, f.x, f.y, f.s, f.s * (0.25 + 0.3 * Math.abs(Math.sin(t * 2 + f.ph))), Math.sin(t * 1.3 + f.ph));
    }

    grass.update(t, dt);
    grass.draw(c, 0);
    // The near bank, so the stream passes behind the foreground.
    c.fillStyle = vgrad(c, h * 0.89, h * 1.0, [[0, "#3b8340"], [0.5, "#256336"], [1, "#174a2c"]]);
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x <= w + 12; x += 12) c.lineTo(x, h * 0.9 + Math.sin(x * 0.008) * 6);
    c.lineTo(w, h);
    c.fill();
    for (let i = 0; i < flowers.length; i++) {
      const f = flowers[i];
      f.pop = Math.max(0, f.pop - dt);
      const { x, y } = bloom(f, t);
      c.strokeStyle = "#4f9a42"; c.lineWidth = 2;
      c.beginPath(); c.moveTo(f.x, f.y); c.quadraticCurveTo(f.x + (x - f.x) * 0.3, (f.y + y) / 2, x, y); c.stroke();
      const q = 5.4 * Math.max(u, 0.85) * (1 + Math.sin(f.pop * 5) * f.pop * 0.35);
      c.fillStyle = f.col;
      for (let p = 0; p < 6; p++) {
        const a = (p / 6) * TAU + f.k + f.pop * 3;
        disc(c, x + Math.cos(a) * q * 0.75, y + Math.sin(a) * q * 0.62, q * 0.52, q * 0.36, a);
      }
      c.fillStyle = f.col === "#ffd84f" ? "#c9822b" : "#ffc93c";
      disc(c, x, y, q * 0.4);
    }
    if (!dark) for (const b of flies) { b.update(t, dt); b.draw(c, t); }
    grass.draw(c, 1);
    grass.draw(c, 2);

    darken(c, w, h, sky.night * 0.7);
    behind(c, () => heavens(c, sky, t, { w, hz: hz(), r: h * 0.032, from: 0.04, to: wide ? 0.46 : 0.9, low: 0.8, high: wide ? 0.17 : 0.24, tones: SKY }));
    if (sky.night > 0) {
      // Somebody's home.
      const hx = w * (wide ? 0.47 : 0.6), hy = midY(hx) + h * 0.012, hs = 34 * u;
      for (const q of [-0.27, 0.48]) {
        c.fillStyle = fade("#ffdf7e", sky.night);
        c.fillRect(hx + (q - 0.13) * hs, hy - hs * 0.45, hs * 0.26, hs * 0.24);
        glow(c, hx + q * hs, hy - hs * 0.33, hs * 1.5, "#ffc95c", sky.night * 0.5);
      }
      fireflies(c, w, h * 0.66, h * 0.95, t, sky.night, u);
    }
    if (light > 0.01) {
      c.globalCompositeOperation = "soft-light";
      c.fillStyle = vgrad(c, 0, h, [[0, fade("#ff9d4d", 0.5 * light)], [0.6, fade("#ffb84d", 0.75 * light)], [1, fade("#7a3f5c", 0.6 * light)]]);
      c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = "source-over";
    }
  }
  function bloom(f: { x: number; y: number; h: number; k: number }, t: number) {
    const a = wind(f.x, t) * 0.4 + Math.sin(f.k) * 0.2;
    return { x: f.x + Math.sin(a) * f.h, y: f.y - Math.cos(a) * f.h };
  }

  return {
    resize,
    frame,
    pointer(p) {
      mouse = p;
      grass?.pointer(p);
      if (p && !dark) for (const b of flies) if (Math.hypot(b.x - p.x, b.y - p.y) < 50 && b.flee(p.x, p.y)) env.discover("butterfly", b.x, b.y);
    },
    spots(): Spot[] {
      const k = rock();
      return [
        { id: "sleeper", label: "Wake whoever is under the tree", x: tree.x - tree.s * 0.11, y: tree.y - tree.s * 0.07, r: tree.s * 0.1 },
        { id: "cat", label: "Pet the cat", x: tree.x + tree.s * 0.19, y: tree.y, r: Math.max(26, tree.s * 0.065) },
        ...(frog.gone <= 0 && frog.jump === 0 ? [{ id: "frog", label: "Poke the frog", x: k.x, y: k.y - 14 * u, r: 28 }] : []),
        ...sheep.map((s, i) => ({ id: `sheep-${i}`, label: "Startle a sheep", x: s.x, y: s.y, r: Math.max(22, s.s * 1.3) })),
        { id: "canopy", label: "Shake the tree", x: tree.x, y: tree.y - tree.s * 0.68, r: tree.s * 0.27 },
        ...flowers.map((f, i) => ({ id: `flower-${i}`, label: "Touch a flower", ...bloom(f, last), r: 20 })),
      ];
    },
    poke(id, x, y) {
      const [kind, n] = id.split("-");
      if (kind === "sleeper") sleeper.wake = 3.4;
      if (kind === "cat") { cat.act = 2.6; env.sound("purr"); }
      if (kind === "frog") { frog.jump = 1; env.sound("croak"); }
      if (kind === "sheep") sheep[+n].hop = 1;
      if (kind === "flower") { flowers[+n].pop = 1.2; env.sound("chime"); }
      if (kind === "canopy") {
        env.sound("rustle");
        fall.forEach((f, i) => { f.x = x + Math.sin(i * 9) * 60; f.y = Math.max(y, tree.y - tree.s * 0.59) + Math.cos(i * 5) * 30; });
      }
      env.discover(kind, x, y);
    },
    tap(x, y) {
      if (onStream(x, y)) { water.add(x, y, 1.2); env.sound("plop"); env.discover("water", x, y); }
      else { grass.impulse(x, y); env.sound("rustle"); }
    },
    dispose() {},
  };
};
