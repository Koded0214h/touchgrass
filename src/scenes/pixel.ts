import { type Sky, STARS, behind, darken, place } from "./sky";
import type { SceneFactory, Spot } from "./types";
import { type Ctx, between, clamp, layer, lerp, noise, pick, rgb, rng, tinted, wind } from "./util";

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const dither = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)];

const SKY = [
  ["#3c8c9c", "#5fa9a3", "#93c7a4", "#cbdca2", "#f5e5a3", "#fbd188"],
  ["#3b7a94", "#5a9a9c", "#a0bf9a", "#e6d692", "#f9c67c", "#f5a468"],
  ["#3d5f86", "#6a7f97", "#b39b93", "#eab582", "#f59b66", "#e87a5b"],
  ["#36456f", "#5d5c84", "#a0718a", "#dd8478", "#f0855c", "#d9634f"],
  ["#263060", "#443d70", "#6f4f7c", "#a5627e", "#c7707a", "#c9796c"],
  ["#1a2350", "#282f62", "#403f73", "#5b4f80", "#785d86", "#8d6b86"],
  ["#0e1638", "#141f47", "#1c2a57", "#273a69", "#365079", "#4b678c"],
];
/** How dark the land is at each step, and which evening tint it wears. */
const DARK = [0, 0, 0, 0, 0.3, 0.54, 0.68];
const TINT = [0, 1, 2, 3, 2, 1, 0];
const NAVY = "#101b48";
const LEAF = ["#1d443a", "#2b6643", "#45874a", "#74ad50", "#b3d364"];
const PINE = ["#1c3f3f", "#25554a", "#357052", "#549059"];
const CLOUD = ["#c98f8a", "#e9b79c", "#fbe0bb", "#fffbe6"];
const INK = "#1b2a2e";

const COLORS: Record<string, string> = {
  r: "#cf4b41", R: "#96343a", h: "#5a3527", s: "#f3bf93", k: INK, b: "#3c78a0", B: "#2a567c", p: "#5d4a63", w: "#fff6dc", W: "#dccfae",
  o: "#ee9a3c", g: "#2f7a52", G: "#1f5745", y: "#ffd75e", l: "#7cc05a", L: "#4b9348", c: "#a97048", C: "#714632",
};
const FISHER = [
  ".....rrrrr....", "....rrrrrrr...", "..RRRrrrrrr...", "....sssshhh...", "....sksshhh...", "....sssssh....", ".....sss......",
  "....bbbbbb....", "...bbbbbbbb...", ".ssbbBbbbcc...", ".sbbbBbbbCc...", "....BBbbbcc...", "....pppppp....", "..pppppppp....",
  "..pppppp......", "..pp..........", "..pp..........", ".hhh..........",
];
const DUCK = ["..gg........", ".gkgg.......", "oogg........", "..ww......w.", "..wwwwwwwww.", "..wWWWwwww..", "...wwwwww..."];
const CHICKEN = ["..r......", ".www.....", "owkw...w.", ".rwwwwww.", "..wWWwww.", "...wwww..", "...o.o..."];
const PECK = [".........", ".........", ".......w.", "..wwwwww.", ".wwWWwww.", "wkwwwww..", "or.o.o..."];
const FROG = [".ww..ww..", ".wk..wk..", "lllllllL.", "lwwwwllLL", "LllllLLlL"];
const APPLE = [".L.", "rrr", "rRr"];
const BIRDS = [["k...k", ".k.k.", "..k.."], [".....", "kk.kk", "..k.."]];

type Sprite = HTMLCanvasElement;
function sprite(rows: string[], flip = false): Sprite {
  const { cv, c } = layer(rows[0].length, rows.length);
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === ".") return;
    c.fillStyle = COLORS[ch];
    c.fillRect(flip ? row.length - 1 - x : x, y, 1, 1);
  }));
  return cv;
}

/** Shaded ball of pixels: the building block for trees, bushes and clouds. */
function ball(c: Ctx, cx: number, cy: number, r: number, tones: string[], squash = 1) {
  for (let y = -r; y <= r; y++)
    for (let x = -r; x <= r; x++) {
      const d = (x * x + (y * y) / (squash * squash)) / (r * r);
      if (d > 1) continue;
      const lit = 0.52 - (x * 0.35 + y * 0.62) / r - d * 0.12;
      const X = Math.round(cx + x), Y = Math.round(cy + y);
      c.fillStyle = tones[clamp(Math.floor(lit * tones.length + dither(X, Y) - 0.5), 0, tones.length - 1)];
      c.fillRect(X, Y, 1, 1);
    }
}

/** Pixel World: a lake drawn on a tiny canvas and scaled up without smoothing. */
export const createPixel: SceneFactory = (env) => {
  const c = env.canvas.getContext("2d")!;
  const r = rng(8);
  let W = 0, H = 0, S = 4;
  let hz = 0, lake = 0, bank = 0;
  let sky: HTMLCanvasElement, land: HTMLCanvasElement, near: HTMLCanvasElement;
  let up: { cv: HTMLCanvasElement; c: Ctx };
  let skyKey = "", tint = -1;
  const DUSK = ["", "#ffe9cf", "#fbd0b4", "#d3a9b4"];
  const lit = { land: null as HTMLCanvasElement | null, clouds: [] as HTMLCanvasElement[] };
  const hour = (src: HTMLCanvasElement, step: number) => (step === 0 ? src : tinted(src, DUSK[step]));
  let clouds: { cv: HTMLCanvasElement; x: number; y: number; v: number }[] = [];
  let tufts: { x: number; y: number; h: number; col: string; tip: string; lean: number; k: number }[] = [];
  let blooms: { x: number; y: number; col: string; pop: number }[] = [];
  let flies: { x: number; y: number; k: number }[] = [];
  let rings: { x: number; y: number; age: number }[] = [];
  let smoke: { x: number; y: number; age: number }[] = [];
  let mouse: { x: number; y: number } | null = null;
  let puffAt = 0;
  const at = { mill: [0, 0], home: [0, 0], tree: [0, 0], dock: [0, 0], frog: [0, 0], hen: [0, 0] };
  const ducks = [{ x: 0, y: 0, dir: 1, dive: 0 }, { x: 0, y: 0, dir: -1, dive: 0 }];
  const act = { spin: 0, angle: 0, catch: 0, lit: 0, hop: 0, gone: 0, hen: 0 };
  let apples: { x: number; y: number; fall: number; floor: number }[] = [];
  const fish = { p: 1, wait: 4, x: 0, y: 0, dir: 1 };
  const art = {
    fisher: sprite(FISHER), duck: [sprite(DUCK, true), sprite(DUCK)], hen: sprite(CHICKEN), peck: sprite(PECK),
    frog: sprite(FROG), apple: sprite(APPLE), birds: BIRDS.map((b) => sprite(b)),
  };

  const box = (k: Ctx, col: string, x: number, y: number, w: number, h: number) => {
    k.fillStyle = col;
    k.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  function line(k: Ctx, col: string, x0: number, y0: number, x1: number, y1: number) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    k.fillStyle = col;
    for (let i = 0; i <= n; i++) k.fillRect(Math.round(lerp(x0, x1, i / n)), Math.round(lerp(y0, y1, i / n)), 1, 1);
  }

  const orbR = () => Math.round(clamp(H * 0.062, 10, 17));
  const path = () => ({ w: W, hz: hz * 0.98, from: 0.06, to: W > H ? 0.6 : 0.85, low: 0.72, high: W > H ? 0.2 : 0.3 });
  function paintSky(step: number, s: Sky) {
    const { cv, c: k } = layer(W, hz + 8);
    const img = k.createImageData(W, hz + 8);
    const cols = SKY[step].map(rgb);
    const isMoon = step > 4;
    const { x: ox, y: oy } = place(isMoon ? s.moon : s.sun, path());
    const sx = Math.round(ox), sy = Math.round(oy), sr = orbR() - (isMoon ? 2 : 0);
    const side = s.phase < 0.5 ? 1 : -1, edge = Math.cos(s.phase * Math.PI * 2);
    const face = (dx: number, dy: number) => {
      if (!isMoon) return rgb(Math.hypot(dx, dy) < sr - 2 ? "#fffbe0" : "#ffe9a6");
      if (dx * side < edge * Math.sqrt(Math.max(0, sr * sr - dy * dy))) return rgb("#2b3a68");
      // A few seas, blocky ones.
      return rgb([[-4, -3, 3], [3, 2, 3], [-2, 5, 2], [5, -5, 2]].some(([a, b, q]) => Math.hypot(dx - a, dy - b) < q) ? "#d9d6b6" : "#fffbe0");
    };
    for (let y = 0; y < hz + 8; y++)
      for (let x = 0; x < W; x++) {
        const d = Math.hypot(x - sx, y - sy);
        let v = Math.pow(y / hz, 1.1) * (cols.length - 1);
        v += Math.max(0, 1 - d / (sr * 4.2)) * 1.5; // halo
        const col = d < sr ? face(x - sx, y - sy) : cols[clamp(Math.floor(v + dither(x, y)), 0, cols.length - 1)];
        const i = (y * W + x) * 4;
        img.data[i] = col[0]; img.data[i + 1] = col[1]; img.data[i + 2] = col[2]; img.data[i + 3] = 255;
      }
    k.putImageData(img, 0, 0);
    sky = cv;
  }

  function resize(w: number, h: number) {
    S = Math.max(2, Math.round(Math.min(h / 205, w / 125)));
    W = Math.ceil(w / S);
    H = Math.ceil(h / S);
    // The backing store is the pixel art itself; CSS scales it up crisply.
    env.canvas.width = W;
    env.canvas.height = H;
    env.canvas.style.width = `${W * S}px`;
    env.canvas.style.height = `${H * S}px`;
    const s = rng(77);
    const wide = W > H;
    hz = Math.round(H * 0.5);
    lake = Math.round(H * 0.62);
    bank = Math.round(H * 0.855);
    skyKey = "";
    lit.land = null;
    up = layer(W, lake);

    clouds = [[0.05, 0.12, 1.1, 2.1], [0.5, 0.05, 0.8, 1.3], [0.78, 0.2, 1.25, 2.6], [0.3, 0.3, 0.6, 3.2]].map(([x, y, q, v]) => {
      const cw = Math.round(62 * q), ch = Math.round(24 * q);
      const l = layer(cw, ch + 2);
      const n = Math.round(9 * q);
      const blobs = Array.from({ length: n }, (_, i) => {
        const p = (i + 0.5) / n;
        const rad = Math.max(3, Math.round(ch * 0.42 * (0.45 + Math.sin(p * Math.PI) * 0.7) * between(s, 0.8, 1.1)));
        return [clamp(p * cw, rad, cw - rad), ch - rad * between(s, 0.8, 1.25), rad];
      }).sort((a, b) => a[1] - b[1]);
      for (const [bx, by, br] of blobs) ball(l.c, bx, by, Math.min(br, by), CLOUD);
      l.c.clearRect(0, ch - 1, cw, 4);
      return { cv: l.cv, x: x * W, y: Math.round(y * hz * 1.3), v };
    });

    const l = layer(W, H);
    const k = l.c;
    // Mountains, lit from the left.
    const f = 200 / Math.max(W, 160);
    const m = (x: number) => hz - 8 - noise(x * 0.028 * f + 3) * H * 0.17 - noise(x * 0.09 * f + 9) * H * 0.045;
    for (let x = 0; x < W; x++) {
      const top = Math.round(m(x));
      for (let y = top; y < hz + 6; y++) {
        // Look uphill at a slant, so faces lean instead of standing in columns.
        const q = x - (y - top) * 0.55;
        const slope = clamp((m(q + 2) - m(q - 2)) * 0.2, -0.24, 0.3);
        const lit = clamp(0.5 - slope - (y - top) * 0.007 + (noise(x * 0.3 + y * 0.11) - 0.5) * 0.35);
        const tones = ["#3f6f80", "#578c8e", "#7fae9c", "#b7cfa4"];
        k.fillStyle = tones[clamp(Math.floor(lit * 4 + dither(x, y) - 0.5), 0, 3)];
        k.fillRect(x, y, 1, 1);
      }
    }
    const hill = (x: number) => hz - noise(x * 0.03 + 20) * H * 0.05;
    const pine = (x: number, y: number, h: number) => {
      for (let i = 0; i < h; i++) {
        const tier = (i % 5) / 5;
        const hw = Math.max(0, Math.round((i / h) * h * 0.24 + tier * 2.2 - 0.6));
        for (let q = -hw; q <= hw; q++) {
          const lit = 0.75 - (q + hw) / (2 * hw + 1) - tier * 0.25 + 0.1;
          k.fillStyle = PINE[clamp(Math.floor(lit * 4 + dither(x + q, y - h + i) - 0.2), 0, 3)];
          k.fillRect(x + q, y - h + i, 1, 1);
        }
      }
      box(k, "#3b2f33", x, y, 1, 2);
    };
    for (let x = -4; x < W + 6; x += 3 + Math.floor(s() * 4)) pine(x, Math.round(hill(x)) + 3, Math.round(between(s, 11, 21)));
    // The far field.
    const greens = ["#3c7f48", "#5c9f4d", "#86bd55", "#b6d565"];
    for (let x = 0; x < W; x++)
      for (let y = Math.round(hill(x)) + 2; y < lake; y++) {
        const v = 1.7 - ((y - hz) / (lake - hz)) * 1.2 + noise(x * 0.06 + y * 0.35) * 1.7;
        k.fillStyle = greens[clamp(Math.floor(v + dither(x, y) - 0.5), 0, 3)];
        k.fillRect(x, y, 1, 1);
      }
    for (let i = 0; i < W * 0.7; i++) {
      const x = Math.floor(s() * W), y = Math.floor(lerp(hz + 5, lake - 3, s()));
      box(k, s() < 0.5 ? "#cfe27a" : "#3c7f48", x, y, 1, 2);
      if (s() < 0.12) box(k, pick(s, ["#fff6dc", "#ffd75e", "#e98a7c"]), x, y - 1, 1, 1);
    }

    at.mill = [Math.round(W * (wide ? 0.17 : 0.2)), lake - 9];
    at.home = [Math.round(W * (wide ? 0.44 : 0.55)), lake - 6];
    at.tree = [Math.round(W * (wide ? 0.83 : 0.87)), lake - 2];
    at.hen = [at.home[0] + 27, lake - 6];

    // Path from the cottage to the water.
    for (let y = at.home[1]; y < lake; y++) box(k, y % 2 ? "#d8b271" : "#c49a5d", at.home[0] + 3 + Math.sin(y * 0.6), y, 5, 1);
    windmill(k);
    cottage(k);
    // Apple tree.
    const [tx, ty] = at.tree;
    for (let y = 0; y < 34; y++) {
      const hw = 3 + (y < 4 ? 3 - y * 0.6 : 0);
      box(k, "#5c3b30", tx - hw, ty - y, hw * 2, 1);
      box(k, "#8b5a3c", tx - hw + 1, ty - y, 2, 1);
    }
    const crown = Array.from({ length: 20 }, (_, i) => {
      const a = i * 2.4, d = Math.sqrt((i + 0.5) / 20);
      return [tx + Math.cos(a) * d * 25, ty - 48 + Math.sin(a) * d * 17, Math.round(between(s, 8, 12))];
    }).sort((a, b) => a[1] - b[1]);
    for (const [x, y, q] of crown) ball(k, x, y, q, LEAF);
    apples = Array.from({ length: 7 }, (_, i) => {
      const a = i * 2.4 + 0.5;
      return { x: Math.round(tx + Math.cos(a) * 21), y: Math.round(ty - 44 + Math.sin(a) * 11), fall: 0, floor: ty - 2 + (i % 3) };
    });
    // Fence and bushes.
    for (let x = at.mill[0] + 20; x < at.home[0] - 24; x += 7) {
      box(k, "#8b5a3c", x, lake - 13, 2, 7);
      box(k, "#b9814f", x, lake - 13, 1, 7);
      box(k, "#a56d45", x, lake - 11, 7, 1);
      box(k, "#a56d45", x, lake - 8, 7, 1);
    }
    for (const [x, q] of [[-19, 6], [20, 5]]) ball(k, at.home[0] + x, at.home[1] - 2, q, LEAF);
    box(k, "#8a6a43", 0, lake - 1, W, 1);
    box(k, "#5d4a3a", 0, lake, W, 1);
    land = l.cv;

    // Near bank and dock.
    const nl = layer(W, H);
    const nk = nl.c;
    for (let x = 0; x < W; x++) {
      const top = bank + Math.round((noise(x * 0.05 + 5) - 0.5) * 7);
      box(nk, "#7a5a3c", x, top, 1, 2);
      for (let y = top + 1; y < H; y++) {
        const tones = ["#1f4d3c", "#2b6643", "#45874a", "#74ad50"];
        nk.fillStyle = tones[clamp(Math.floor(3.2 - ((y - top) / (H - top)) * 3.2 + dither(x, y) - 0.4), 0, 3)];
        nk.fillRect(x, y, 1, 1);
      }
    }
    const dy = Math.round(lerp(lake, bank, 0.5));
    const dx = Math.round(W * (wide ? 0.66 : 0.6));
    at.dock = [dx, dy];
    for (let x = dx + 4; x < W; x += 17) {
      box(nk, "#4a3029", x, dy, 3, 13);
      box(nk, "#7b4b35", x, dy, 1, 12);
    }
    box(nk, "#d9a566", dx, dy - 1, W, 1);
    for (let x = dx; x < W; x++) box(nk, x % 6 === 0 ? "#714632" : "#b0734a", x, dy, 1, 3);
    box(nk, "#5d3b2e", dx, dy + 3, W, 1);
    // Bucket.
    box(nk, "#8fa5a8", dx + 20, dy - 7, 7, 6);
    box(nk, "#64797f", dx + 24, dy - 7, 3, 6);
    box(nk, "#3c78a0", dx + 21, dy - 7, 5, 1);
    near = nl.cv;

    at.frog = [Math.round(W * 0.16), Math.round(lerp(lake, bank, 0.68))];
    ducks[0] = { x: W * 0.32, y: lerp(lake, bank, 0.36), dir: 1, dive: 0 };
    ducks[1] = { x: W * 0.42, y: lerp(lake, bank, 0.56), dir: 1, dive: 0 };
    tufts = [];
    for (let row = 0, y = bank + 5; y < H + 8; y += 4, row++)
      for (let x = 0; x < W; x += 2 + Math.floor(s() * 3)) {
        const q = row / ((H - bank) / 4);
        const [col, tip] = pick(s, q < 0.35 ? [["#45874a", "#b3d364"], ["#3c7f48", "#8fc257"]] : q < 0.75 ? [["#2b6643", "#74ad50"], ["#26593f", "#5c9f4d"]] : [["#1d443a", "#45874a"], ["#1b3d36", "#357048"]]);
        tufts.push({ x, y, h: Math.round(between(s, 5, 9) + q * 5), col, tip, lean: 0, k: s() * 9 });
      }
    blooms = Array.from({ length: Math.round(W / 14) }, () => ({ x: Math.floor(s() * W), y: Math.round(between(s, bank + 5, H - 6)), col: pick(s, ["#fff6dc", "#ffd75e", "#e98a7c", "#d9a5d6"]), pop: 0 })).sort((a, b) => a.y - b.y);
    flies = Array.from({ length: 16 }, () => ({ x: s() * W, y: lerp(lake, H, s()), k: s() * 20 }));
    rings = [];
    smoke = [];
  }

  function windmill(k: Ctx) {
    const [x, y] = at.mill;
    for (let i = 0; i < 34; i++) {
      const hw = Math.round(lerp(9, 5, i / 34));
      for (let q = -hw; q < hw; q++) {
        const lit = 1 - (q + hw) / (hw * 2);
        k.fillStyle = ["#b59a77", "#dccfae", "#fff6dc"][clamp(Math.floor(lit * 3 + dither(x + q, y - i) - 0.5), 0, 2)];
        k.fillRect(x + q, y - i, 1, 1);
      }
    }
    for (let i = 0; i < 7; i++) box(k, i < 2 ? "#96343a" : "#cf4b41", x - 7 + i, y - 35 - i, 14 - i * 2, 1);
    box(k, "#714632", x - 2, y - 7, 5, 8);
    box(k, "#a97048", x - 2, y - 7, 1, 8);
    box(k, "#3b5a66", x - 1, y - 21, 3, 4);
  }

  function cottage(k: Ctx) {
    const [x, y] = at.home;
    box(k, "#fff0cb", x - 15, y - 13, 30, 14);
    box(k, "#dccfae", x + 9, y - 13, 6, 14);
    for (const q of [-15, -6, 9, 14]) box(k, "#8b5a3c", x + q, y - 13, 1, 14);
    box(k, "#64797f", x - 15, y, 30, 1);
    box(k, "#8b6d62", x + 7, y - 30, 5, 10);
    box(k, "#6b5049", x + 10, y - 30, 2, 10);
    for (let i = 0; i < 12; i++) {
      box(k, i % 3 === 0 ? "#96343a" : "#cf4b41", x - 18 + i, y - 13 - i, 36 - i * 2, 1);
      if (i % 3 === 1) for (let q = -16 + i; q < 16 - i; q += 5) box(k, "#e5715a", x + q + (i % 2) * 2, y - 13 - i, 2, 1);
    }
    box(k, "#714632", x + 1, y - 9, 6, 10);
    box(k, "#a97048", x + 1, y - 9, 1, 10);
    box(k, "#ffd75e", x + 5, y - 4, 1, 1);
  }

  function tower(k: Ctx, t: number, light: number) {
    // Windows glow as the light goes.
    const [x, y] = at.home;
    const on = act.lit > 0 || light > 0.45;
    box(k, "#714632", x - 13, y - 10, 6, 6);
    box(k, on ? "#ffe680" : "#7fb6b8", x - 12, y - 9, 4, 4);
    box(k, "#714632", x - 10, y - 9, 1, 4);
    if (act.lit > 0) box(k, INK, x - 12 + Math.floor(t * 3) % 3, y - 7, 1, 2);
    const [mx, my] = at.mill;
    const hx = mx, hy = my - 32;
    for (let i = 0; i < 4; i++) {
      const a = act.angle + (i * Math.PI) / 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      line(k, "#5c3b30", hx, hy, hx + ca * 21, hy + sa * 21);
      for (let q = 6; q <= 20; q += 1)
        for (let e = 1; e <= 4; e++) {
          k.fillStyle = e === 4 || q % 4 === 0 ? "#dccfae" : "#fff6dc";
          k.fillRect(Math.round(hx + ca * q - sa * e), Math.round(hy + sa * q + ca * e), 1, 1);
        }
    }
    box(k, INK, hx - 1, hy - 1, 3, 3);
  }

  function frame(t: number, dt: number, now: Sky) {
    if (!land) return;
    const light = now.dusk;
    const step = now.night > 0 ? 3 + Math.ceil(now.night * 3 - 0.001) : clamp(Math.round(light * 3), 0, 3);
    const orb = place(step > 4 ? now.moon : now.sun, path());
    const key = [step, Math.round(orb.x), Math.round(orb.y)].join();
    if (key !== skyKey) {
      skyKey = key;
      paintSky(step, now);
    }
    if (tint !== TINT[step] || !lit.land) {
      tint = TINT[step];
      lit.land = hour(land, tint);
      lit.clouds = clouds.map((q) => hour(q.cv, tint));
    }
    const k = up.c;
    act.spin = Math.max(0, act.spin - dt * 0.6);
    act.angle += dt * (0.35 + act.spin * 7);
    act.lit = Math.max(0, act.lit - dt);
    act.catch = Math.max(0, act.catch - dt);
    act.hen = Math.max(0, act.hen - dt);

    // Everything above the waterline is composed first so the lake can mirror it.
    k.clearRect(0, 0, W, lake);
    clouds.forEach((cl, i) => {
      cl.x += cl.v * dt;
      if (cl.x > W + 4) cl.x = -cl.cv.width - 4;
      k.drawImage(lit.clouds[i], Math.round(cl.x), cl.y);
    });
    if (step < 5) for (let i = 0; i < 5; i++) {
      const x = ((t * 9 + i * 11) % (W + 120)) - 50;
      k.drawImage(art.birds[Math.floor(t * 4 + i * 0.7) % 2], Math.round(x), Math.round(hz * 0.36 + Math.abs(i - 2) * 5 + Math.sin(t + i) * 2));
    }
    k.drawImage(lit.land, 0, 0);
    tower(k, t, light);
    puffAt -= dt;
    if (puffAt <= 0 && dt > 0) {
      puffAt = act.lit > 0 ? 0.25 : 0.8;
      smoke.push({ x: at.home[0] + 9, y: at.home[1] - 31, age: 0 });
    }
    smoke = smoke.filter((s) => (s.age += dt) < 5);
    for (const s of smoke) {
      const q = Math.round(1 + s.age * 0.9);
      const sx = Math.round(s.x + s.age * s.age * 1.3 + Math.sin(s.age * 2)), sy = Math.round(s.y - s.age * 6);
      for (let y = -q; y <= q; y++) for (let x = -q; x <= q; x++)
        if (x * x + y * y <= q * q && dither(sx + x, sy + y) > s.age / 5) { k.fillStyle = "#fff6dc"; k.fillRect(sx + x, sy + y, 1, 1); }
    }
    for (const a of apples) {
      if (a.fall > 0) a.fall += dt * 60;
      const y = Math.min(a.floor, a.y + (a.fall * a.fall) / 60);
      k.drawImage(art.apple, a.x, Math.round(y) - 2);
    }
    const jump = act.hen > 0 ? Math.abs(Math.sin(act.hen * 9)) * 7 : 0;
    const henX = at.hen[0] + Math.round(Math.sin(t * 0.23) * 5);
    k.drawImage(jump === 0 && Math.sin(t * 1.9) > 0.25 && Math.sin(t * 9) > -0.4 ? art.peck : art.hen, henX, Math.round(at.hen[1] - 6 - jump));

    darken(k, W, lake, DARK[step], NAVY);
    if (step > 3) {
      // Lamplight in the cottage window.
      const [x, y] = at.home;
      box(k, "#ffe680", x - 12, y - 9, 4, 4);
      box(k, "#714632", x - 10, y - 9, 1, 4);
      k.fillStyle = "rgba(255,214,110,.22)";
      k.fillRect(x - 15, y - 11, 10, 8); k.fillRect(x - 14, y - 12, 8, 10);
    }
    behind(k, () => {
      if (step > 4) for (const [x, y, size, q] of STARS) {
        const X = Math.round(x * W), Y = Math.round(y * hz);
        if (Math.sin(t * 1.4 + q * 7) < -0.75 || Math.hypot(X - orb.x, Y - orb.y) < orbR() + 1) continue;
        k.fillStyle = step === 5 ? "#8f8fb8" : size > 1.1 ? "#fffbe0" : "#a9b9e2";
        k.fillRect(X, Y, 1, 1);
        if (size > 1.7) { k.fillStyle = "#6f83b8"; k.fillRect(X - 1, Y, 3, 1); k.fillRect(X, Y - 1, 1, 3); }
      }
      k.drawImage(sky, 0, 0);
    });

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, W, H);

    // Lily pads and frog.
    const [fx, fy] = at.frog;
    for (const [dx, dy, w2] of [[-7, 2, 16], [13, 7, 11], [-20, 9, 10]]) {
      box(c, "#1f5745", fx + dx, fy + dy + 2, w2, 2);
      box(c, "#4b9348", fx + dx + 1, fy + dy, w2 - 2, 3);
      box(c, "#7cc05a", fx + dx + 2, fy + dy, w2 - 5, 1);
    }
    box(c, "#f3b8c0", fx + 17, fy + 4, 3, 3); box(c, "#fff6dc", fx + 18, fy + 4, 1, 2);
    if (act.gone > 0) act.gone -= dt;
    else {
      let hx = fx - 4, hy = fy - 3;
      if (act.hop > 0) {
        act.hop = Math.max(0, act.hop - dt * 1.4);
        const p = 1 - act.hop;
        hx += p * 34; hy += p * 6 - Math.sin(p * Math.PI) * 24;
        if (act.hop === 0) { rings.push({ x: hx + 4, y: hy + 4, age: 0 }); env.sound("plop"); act.gone = 5; }
      }
      c.drawImage(art.frog, Math.round(hx), Math.round(hy));
    }

    for (const d of ducks) {
      d.dive = Math.max(0, d.dive - dt);
      d.x += d.dir * dt * (d.dive > 0 ? 14 : 3.2);
      if (d.x > W * 0.56) d.dir = -1;
      if (d.x < W * 0.24) d.dir = 1;
      const y = Math.round(d.y + Math.sin(t * 1.8 + d.y) * 0.8 - (d.dive > 0 ? Math.abs(Math.sin(d.dive * 8)) * 4 : 0));
      c.drawImage(art.duck[d.dir > 0 ? 0 : 1], Math.round(d.x), y);
      c.fillStyle = "#a9dccb";
      c.fillRect(Math.round(d.x) + (d.dir > 0 ? -6 : 12), Math.round(d.y) + 6, 6, 1);
      c.fillRect(Math.round(d.x) + (d.dir > 0 ? -3 : 11), Math.round(d.y) + 8, 5, 1);
    }

    // Something jumps, now and then.
    fish.wait -= dt;
    if (fish.wait < 0 && fish.p >= 1) {
      fish.p = 0; fish.wait = between(r, 5, 12); fish.dir = r() < 0.5 ? 1 : -1;
      fish.x = between(r, W * 0.25, W * 0.55); fish.y = lerp(lake, bank, between(r, 0.4, 0.8));
      rings.push({ x: fish.x, y: fish.y, age: 0 });
    }
    if (fish.p < 1) {
      fish.p += dt * 1.1;
      const x = Math.round(fish.x + fish.dir * fish.p * 22), y = Math.round(fish.y - Math.sin(Math.min(1, fish.p) * Math.PI) * 17);
      box(c, "#dfeee0", x - 2, y, 5, 2); box(c, "#7fa9b8", x - 2, y - 1, 4, 1); box(c, "#7fa9b8", x - 4 * fish.dir, y - 1, 1, 3); box(c, INK, x + fish.dir, y, 1, 1);
      if (fish.p >= 1) rings.push({ x, y: fish.y, age: 0 });
    }

    c.drawImage(near, 0, 0);
    // Fisher, rod, line and float.
    const [dx, dy] = at.dock;
    const pull = act.catch > 0 ? Math.sin(clamp((2.6 - act.catch) * 1.6) * Math.PI * 0.5) : 0;
    const bob = Math.round(Math.sin(t * 1.5));
    c.drawImage(art.fisher, dx - 1, dy - 14);
    const tipX = dx - 24 + pull * 9, tipY = dy - 18 - pull * 14 + bob * 0.4;
    line(c, "#714632", dx, dy - 4, tipX, tipY);
    const bx = dx - 34, by = Math.round(lerp(lake, bank, 0.62)) + 6;
    const ly = lerp(by + bob, dy - 14, pull);
    line(c, "#fff6dc", tipX, tipY, lerp(bx, tipX, pull), ly);
    if (pull > 0.2) { box(c, "#ee9a3c", tipX - 2, ly, 4, 5); box(c, "#96343a", tipX - 3 + Math.round(Math.sin(t * 20)), ly + 5, 6, 1); }
    else { box(c, "#cf4b41", bx - 1, by + bob - 2, 3, 2); box(c, "#fff6dc", bx - 1, by + bob, 3, 1); }

    // Foreground grass, bending one pixel at a time.
    let bi = 0;
    const mx = mouse ? mouse.x / S : -999, my = mouse ? mouse.y / S : -999;
    for (const g of tufts) {
      while (bi < blooms.length && blooms[bi].y < g.y) flower(blooms[bi++], t, dt);
      let want = (wind(g.x * S, t) - 0.2) * 5;
      const ddx = g.x - mx;
      if (Math.abs(ddx) < 15 && Math.abs(g.y - 5 - my) < 15) want += (ddx < 0 ? -1 : 1) * (1 - Math.abs(ddx) / 15) * 7;
      g.lean = dt > 0 ? g.lean + (want - g.lean) * Math.min(1, dt * 9) : g.lean || 1;
      for (let y = 0; y < g.h; y++) {
        const p = y / g.h;
        c.fillStyle = p > 0.62 ? g.tip : g.col;
        c.fillRect(g.x + Math.round(g.lean * p * p), g.y - y, p < 0.3 ? 2 : 1, 1);
      }
    }
    while (bi < blooms.length) flower(blooms[bi++], t, dt);

    darken(c, W, H, DARK[step], NAVY);
    behind(c, () => drawLake(t, dt, step, orb.x));

    if (light > 0.35)
      for (const f of flies) {
        const on = Math.sin(t * 1.4 + f.k) * smoothstep(light);
        if (on < 0.2) continue;
        const x = Math.round(f.x + Math.sin(t * 0.5 + f.k) * 12), y = Math.round(f.y + Math.cos(t * 0.7 + f.k * 2) * 8);
        box(c, "#fff3a0", x, y, 1, 1);
        if (on > 0.6) { c.fillStyle = "rgba(255,230,120,.35)"; c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3); }
      }
    if (tint > 0) {
      c.globalCompositeOperation = "multiply";
      c.fillStyle = DUSK[tint];
      c.fillRect(0, lake + 1, W, H - lake);
      c.globalCompositeOperation = "source-over";
    }
  }
  /** A wobbling mirror, tinted, with glints. Slipped in behind the ducks, so front to back. */
  function drawLake(t: number, dt: number, step: number, orbX: number) {
    const late = step > 4;
    const [pale, glint] = late ? ["#e8eeff", "#6f88c4"] : ["#fff6dc", "#a9dccb"];
    const span = H - lake;
    rings = rings.filter((q) => (q.age += dt) < 2);
    for (const q of rings)
      for (let n = 0; n < 2; n++) {
        const a = q.age - n * 0.35;
        if (a < 0) continue;
        const rx = Math.round(2 + a * 11), ry = Math.max(1, Math.round(rx * 0.3));
        c.fillStyle = a < 1 ? pale : glint;
        for (let e = 0; e < 40; e++) {
          const th = (e / 40) * Math.PI * 2;
          if (a > 1 && e % 2) continue;
          c.fillRect(Math.round(q.x + Math.cos(th) * rx), Math.round(q.y + Math.sin(th) * ry), 1, 1);
        }
      }
    // The moon lays a path across the water.
    if (late) for (let y = 2; y < bank - lake; y += 2) {
      const wide = 2 + y * 0.22 + Math.sin(t * 2.1 + y * 1.3) * 2.5;
      c.fillStyle = y % 6 ? "#b9c8f0" : "#fffbe0";
      c.fillRect(Math.round(orbX - wide + Math.sin(t * 1.3 + y) * 2), lake + 1 + y, Math.round(wide * 2 * Math.abs(Math.sin(y * 2.4 + t * 0.9))), 1);
    }
    for (let i = 0; i < W * 0.45; i++) {
      const yy = lake + 3 + Math.floor(((i * 37) % 100) / 100 * (bank - lake));
      const on = Math.sin(t * 1.3 + i * 1.7);
      if (on < (late ? 0.6 : 0.35)) continue;
      const len = Math.round((on - 0.2) * (3 + (yy - lake) * 0.12));
      c.fillStyle = i % 5 === 0 ? pale : glint;
      c.fillRect(Math.round((i * 53.7 + t * 1.5) % W), yy, len, 1);
    }
    c.fillStyle = late ? "rgba(24,40,92,.34)" : step > 1 ? "rgba(52,72,120,.42)" : "rgba(38,112,132,.42)";
    c.fillRect(0, lake + 1, W, span);
    for (let y = 0; y < span; y++) {
      const src = lake - 2 - Math.floor(y * 1.25);
      if (src < 0) break;
      const amp = 0.6 + y * 0.035;
      const off = Math.round(Math.sin(y * 0.9 + t * 1.9) * amp + Math.sin(y * 0.37 - t * 1.1) * amp * 0.7);
      c.drawImage(up.cv, 0, src, W, 1, off, lake + 1 + y, W, 1);
      if (off > 0) c.drawImage(up.cv, 0, src, off, 1, 0, lake + 1 + y, off, 1);
      else if (off < 0) c.drawImage(up.cv, W + off, src, -off, 1, W + off, lake + 1 + y, -off, 1);
    }
    box(c, late ? "#1d2440" : "#5d4a3a", 0, lake, W, 1);
    c.drawImage(up.cv, 0, 0);
  }
  const smoothstep = (l: number) => clamp((l - 0.35) * 3);

  function flower(b: (typeof blooms)[number], t: number, dt: number) {
    b.pop = Math.max(0, b.pop - dt);
    const x = b.x + Math.round((wind(b.x * S, t) - 0.2) * 3), y = b.y - 9 - Math.round(Math.abs(Math.sin(b.pop * 9)) * 4);
    line(c, "#357048", b.x, b.y, x, y + 2);
    c.fillStyle = b.col;
    c.fillRect(x - 1, y, 3, 1);
    c.fillRect(x, y - 1, 1, 3);
    if (b.pop > 0) { c.fillRect(x - 2, y - 2, 1, 1); c.fillRect(x + 2, y - 2, 1, 1); c.fillRect(x - 2, y + 2, 1, 1); c.fillRect(x + 2, y + 2, 1, 1); }
    c.fillStyle = "#c9822b";
    c.fillRect(x, y, 1, 1);
  }

  return {
    resize,
    frame,
    pointer(p) { mouse = p; },
    spots(): Spot[] {
      const q = (id: string, label: string, x: number, y: number, rad: number): Spot => ({ id, label, x: x * S, y: y * S, r: Math.max(24, rad * S) });
      return [
        q("fisher", "Ask what's biting", at.dock[0] + 6, at.dock[1] - 6, 11),
        ...ducks.map((d, i) => q(`duck-${i}`, "Talk to a duck", d.x + 6, d.y + 4, 8)),
        q("chicken", "Surprise the chicken", at.hen[0] + 4, at.hen[1] - 3, 7),
        q("windmill", "Spin the windmill", at.mill[0], at.mill[1] - 26, 21),
        q("cottage", "Knock at the cottage", at.home[0], at.home[1] - 11, 15),
        q("apple", "Shake down an apple", at.tree[0], at.tree[1] - 46, 25),
        ...(act.gone <= 0 && act.hop === 0 ? [q("frog", "Poke the frog", at.frog[0], at.frog[1], 8)] : []),
        ...blooms.map((b, i) => q(`flower-${i}`, "Touch a flower", b.x, b.y - 9, 4)),
      ];
    },
    poke(id, x, y) {
      const [kind, n] = id.split("-");
      if (kind === "fisher") { act.catch = 2.6; env.sound("plop"); rings.push({ x: at.dock[0] - 34, y: lerp(lake, bank, 0.62) + 6, age: 0 }); }
      if (kind === "duck") { ducks[+n].dive = 1.2; env.sound("blip"); }
      if (kind === "windmill") { act.spin = 1; env.sound("rustle"); }
      if (kind === "cottage") { act.lit = 5; env.sound("knock"); }
      if (kind === "chicken") { act.hen = 1.1; env.sound("blip"); }
      if (kind === "frog") { act.hop = 1; env.sound("croak"); }
      if (kind === "flower") { blooms[+n].pop = 0.8; env.sound("chime"); }
      if (kind === "apple") {
        env.sound("rustle");
        const a = apples.find((q) => q.fall === 0);
        if (a) a.fall = 1;
        else for (const q of apples) q.fall = 0;
      }
      env.discover(kind, x, y);
    },
    tap(x, y) {
      const X = x / S, Y = y / S;
      if (Y > lake + 2 && Y < bank) { rings.push({ x: X, y: Y, age: 0 }); env.sound("plop"); env.discover("water", x, y); }
      else env.sound("rustle");
    },
    dispose() {},
  };
};
