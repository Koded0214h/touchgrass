import { Grass } from "./grass";
import { Butterfly } from "./paint";
import { type Sky, STARS, behind, crescent, darken, fireflies, hue, moonPhase, place, skyNow } from "./sky";
import type { SceneFactory, Spot } from "./types";
import { type Ctx, type Rng, TAU, between, clamp, disc, fade, glow, layer, lerp, noise, rng, vgrad, wind } from "./util";

export const INK = "#2c4038";
export type P = [number, number];

/** A slightly unsteady hand: wobbly outlines, fills that miss the lines, crayon texture. */
export class Pen {
  constructor(readonly c: Ctx, readonly r: Rng, private amp = 1.3) {}
  private trace(pts: P[], closed: boolean, amp = this.amp) {
    const q = pts.map(([x, y]) => [x + (this.r() - 0.5) * 2 * amp, y + (this.r() - 0.5) * 2 * amp] as P);
    const n = q.length;
    const at = (i: number) => (closed ? q[(i + n) % n] : q[clamp(i, 0, n - 1)]);
    const c = this.c;
    c.beginPath();
    c.moveTo(...at(0));
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const [a, b, d, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      c.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, d[0], d[1]);
    }
    if (closed) c.closePath();
  }
  shape(pts: P[], fill: string, o: { lw?: number; crayon?: string; miss?: number } = {}) {
    const c = this.c;
    const miss = o.miss ?? 1.6;
    c.save();
    c.translate(miss, miss * 0.8);
    this.trace(pts, true, 0.4);
    c.fillStyle = fill;
    c.fill();
    c.clip();
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    c.strokeStyle = o.crayon ?? fade("#ffffff", 0.2);
    for (let x = x0 - (y1 - y0) * 0.5; x < x1; x += 3.6) {
      c.lineWidth = between(this.r, 0.6, 2.2);
      c.globalAlpha = between(this.r, 0.25, 1);
      c.beginPath();
      c.moveTo(x + this.r() * 3, y1);
      c.lineTo(x + (y1 - y0) * 0.5 + this.r() * 3, y0);
      c.stroke();
    }
    c.restore();
    this.ink(pts, true, o.lw);
  }
  ink(pts: P[], closed = false, lw = 2, color = INK) {
    const c = this.c;
    c.strokeStyle = color;
    c.lineCap = c.lineJoin = "round";
    this.trace(pts, closed);
    c.lineWidth = lw;
    c.stroke();
    // A second, fainter pass, the way you'd go over a pencil line.
    c.globalAlpha = 0.45;
    this.trace(pts, closed);
    c.lineWidth = lw * 0.55;
    c.stroke();
    c.globalAlpha = 1;
  }
  oval(x: number, y: number, rx: number, ry: number, fill: string, o: Parameters<Pen["shape"]>[2] = {}) {
    this.shape(Array.from({ length: 10 }, (_, i) => [x + Math.cos((i / 10) * TAU) * rx, y + Math.sin((i / 10) * TAU) * ry] as P), fill, o);
  }
  dot(x: number, y: number, rx: number, ry = rx, color = INK) {
    this.c.fillStyle = color;
    disc(this.c, x + (this.r() - 0.5) * 0.5, y + (this.r() - 0.5) * 0.5, rx, ry);
  }
}

/** Three drawings of the same thing; cycling them makes the line "boil" like hand animation. */
interface Cel { frames: HTMLCanvasElement[]; w: number; h: number; ox: number; oy: number }

const flip = (pts: P[]): P[] => pts.map(([x, y]) => [-x, y]);

export function fox(p: Pen, looking: boolean) {
  const fur = "#dd8448", dark = "#5a3d3a", white = "#fdf6e3";
  p.shape([[26, -14], [62, -8], [92, -34], [100, -74], [86, -108], [68, -92], [70, -62], [50, -40], [28, -34]], fur);
  p.shape([[86, -108], [102, -84], [98, -70], [84, -78], [68, -92]], white, { crayon: fade("#cdbfa0", 0.3) });
  p.shape([[-36, -2], [-42, -40], [-26, -86], [0, -94], [26, -86], [42, -40], [36, -2], [0, 3]], fur);
  p.oval(0, -40, 21, 34, white, { crayon: fade("#cdbfa0", 0.3), lw: 1.2 });
  p.oval(-21, -4, 17, 9, dark);
  p.oval(21, -4, 17, 9, dark);
  for (const f of [(q: P[]) => q, flip]) {
    p.shape(f([[-42, -134], [-46, -176], [-30, -166], [-12, -146]]), fur);
    p.shape(f([[-36, -144], [-38, -164], [-24, -150]]), dark, { lw: 1 });
  }
  p.shape([[-52, -118], [-44, -140], [-20, -150], [0, -151], [20, -150], [44, -140], [52, -118], [24, -96], [0, -84], [-24, -96]], fur);
  for (const f of [(q: P[]) => q, flip]) p.shape(f([[-50, -117], [-26, -114], [-8, -102], [0, -86], [-22, -96]]), white, { crayon: fade("#cdbfa0", 0.25), lw: 1.1 });
  p.dot(0, -88, 6, 4.6);
  const g = "#7b5570";
  for (const x of [-19, 19]) {
    p.c.fillStyle = fade("#ffffff", 0.5);
    disc(p.c, x, -119, 12);
    p.ink(Array.from({ length: 9 }, (_, i) => [x + Math.cos((i / 9) * TAU) * 13, -119 + Math.sin((i / 9) * TAU) * 13] as P), true, 2.2, g);
    if (looking) p.dot(x, -121, 3.6, 4.8);
    else p.ink([[x - 7, -117], [x, -113], [x + 7, -117]], false, 2.4);
  }
  p.ink([[-6, -121], [0, -124], [6, -121]], false, 2.2, g);
  // The book.
  p.shape([[-44, -30], [-45, -66], [-22, -70], [0, -62], [22, -70], [45, -66], [44, -30], [22, -34], [0, -26], [-22, -34]], "#5f8f86", { crayon: fade("#dff0d8", 0.3) });
  p.ink([[0, -62], [0, -27]], false, 1.8);
  p.shape([[14, -44], [22, -56], [31, -46], [22, -40]], "#f0c556", { lw: 1.2 });
  p.oval(-43, -46, 8, 10, dark);
  p.oval(43, -46, 8, 10, dark);
}

export function mushroom(p: Pen, cap: string, open: boolean) {
  const cream = "#fbf1d6";
  p.shape([[-36, 0], [-29, -50], [-34, -100], [34, -100], [29, -50], [36, 0], [0, 3]], cream, { crayon: fade("#d8c69c", 0.4) });
  p.shape([[-66, -88], [-40, -104], [40, -104], [66, -88], [30, -80], [0, -77], [-30, -80]], "#e6d3ac", { crayon: fade("#a88d62", 0.4), lw: 1.4 });
  p.shape([[38, -160], [38, -196], [54, -196], [55, -146]], "#a58474");
  p.shape([[-92, -88], [-88, -128], [-52, -168], [0, -184], [52, -168], [88, -128], [92, -88], [48, -99], [0, -103], [-48, -99]], cap);
  for (const [x, y, a, b] of [[-46, -132, 14, 11], [4, -156, 17, 11], [50, -128, 12, 10], [-12, -122, 9, 7], [24, -120, 7, 6]]) p.oval(x, y, a, b, cream, { crayon: fade("#e8d9b4", 0.5), lw: 1.3 });
  p.oval(0, -72, 10, 10, "#ffdf7e", { lw: 1.8 });
  p.ink([[0, -82], [0, -62]], false, 1.3);
  p.ink([[-10, -72], [10, -72]], false, 1.3);
  const arch: P[] = [[-15, 0], [-15, -30], [-8, -43], [0, -46], [8, -43], [15, -30], [15, 0]];
  if (open) {
    p.shape(arch, "#4d3a36", { miss: 0 });
    // Whoever lives here, waving.
    p.oval(0, -10, 8, 11, "#b9a99c", { lw: 1.4 });
    p.oval(-7, -30, 5, 5, "#d9b9ae", { lw: 1.2 });
    p.oval(7, -30, 5, 5, "#d9b9ae", { lw: 1.2 });
    p.oval(0, -23, 8, 7, "#b9a99c", { lw: 1.4 });
    p.dot(-3, -24, 1.4);
    p.dot(3, -24, 1.4);
    p.dot(0, -20, 1.6, 1.2, "#cf6a55");
    p.ink([[7, -14], [12, -20], [11, -27]], false, 2.4);
    p.shape([[-15, 0], [-15, -36], [-31, -40], [-31, 4]], "#b5704f");
  } else {
    p.shape(arch, "#b5704f", { miss: 0.6 });
    p.dot(9, -20, 2.2, 2.2, "#f0c556");
    p.ink([[-5, -4], [-5, -38]], false, 1);
    p.ink([[4, -4], [4, -40]], false, 1);
  }
  p.shape([[-24, 5], [-18, -2], [18, -2], [24, 5], [0, 8]], "#a9ab98", { lw: 1.4 });
}

function snail(p: Pen) {
  p.shape([[-62, 2], [-50, -8], [-20, -14], [26, -16], [40, -40], [54, -46], [62, -34], [56, -12], [40, 0], [0, 3]], "#e8c78e", { crayon: fade("#b98f57", 0.35) });
  p.ink([[50, -44], [52, -64]], false, 2);
  p.ink([[58, -42], [66, -60]], false, 2);
  p.dot(52, -66, 3.2);
  p.dot(67, -62, 3.2);
  p.ink([[50, -28], [55, -25], [59, -28]], false, 1.6);
  p.shape([[-2, -72], [-2, -92], [10, -92], [10, -68]], "#a58474");
  p.oval(-10, -42, 38, 34, "#d98a80", { crayon: fade("#fff0dc", 0.3) });
  const spiral: P[] = Array.from({ length: 22 }, (_, i) => {
    const a = i * 0.52 + 0.4, d = 30 - i * 1.25;
    return [-10 + Math.cos(a) * d, -42 + Math.sin(a) * d * 0.9];
  });
  p.ink(spiral, false, 2);
  p.oval(-10, -43, 9, 9, "#ffdf7e", { lw: 1.6 });
  p.ink([[-10, -52], [-10, -34]], false, 1.2);
}

function hedgehog(p: Pen) {
  const spikes: P[] = [];
  for (let i = 0; i <= 26; i++) {
    const a = Math.PI * (1.08 - (i / 26) * 1.16);
    const d = i % 2 ? 40 : 46;
    spikes.push([Math.cos(a) * d, -14 - Math.sin(a) * d]);
  }
  p.shape(spikes, "#7a5f55", { crayon: fade("#e8cfa8", 0.35), lw: 1.7 });
  p.shape([[-22, 0], [-25, -22], [-12, -36], [0, -38], [12, -36], [25, -22], [22, 0]], "#f0d9b5", { crayon: fade("#c9a878", 0.3) });
  p.dot(-9, -22, 2.6, 3.2);
  p.dot(9, -22, 2.6, 3.2);
  p.dot(0, -14, 4, 3);
  p.dot(-15, -14, 4, 2.4, fade("#e39a94", 0.8));
  p.dot(15, -14, 4, 2.4, fade("#e39a94", 0.8));
  p.ink([[-4, -8], [0, -6], [4, -8]], false, 1.5);
}

export function sunFace(p: Pen, awake: boolean) {
  p.oval(0, 0, 54, 53, "#f4c95a", { crayon: fade("#fff3c2", 0.5), lw: 2.4 });
  for (const x of [-19, 19]) {
    if (awake) p.dot(x, -8, 4, 5.4);
    else p.ink([[x - 9, -6], [x, -1], [x + 9, -6]], false, 2.4);
    p.dot(x * 1.6, 10, 8, 5, fade("#e68a62", 0.55));
  }
  p.ink([[-14, 12], [-6, 20], [6, 20], [14, 12]], false, 2.4);
}

/** Asleep on the job, in tonight's phase. */
export function moonFace(p: Pen, awake: boolean, phase: number) {
  p.oval(0, 0, 50, 50, "#5f6a96", { crayon: fade("#8c96bd", 0.4), lw: 2.4 });
  p.shape(crescent(49, phase), "#fbeebc", { crayon: fade("#ffffff", 0.5), lw: 1.6, miss: 0 });
  for (const x of [-17, 17]) {
    if (awake) p.dot(x, -8, 4, 5.4);
    else p.ink([[x - 8, -8], [x, -3], [x + 8, -8]], false, 2.4);
    p.dot(x * 1.6, 9, 7, 4.5, fade("#e68a62", 0.45));
  }
  if (awake) p.ink([[-12, 12], [-5, 19], [5, 19], [12, 12]], false, 2.4);
  else p.oval(0, 16, 4.5, 5, "#8a5a5a", { lw: 1.8 });
}
export function starCel(p: Pen) {
  const pts: P[] = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU, q = i % 2 ? 6 : 14; return [Math.sin(a) * q, -Math.cos(a) * q]; });
  p.c.lineJoin = "round";
  p.c.beginPath();
  for (const [x, y] of pts) p.c.lineTo(x + (p.r() - 0.5) * 1.6, y + (p.r() - 0.5) * 1.6);
  p.c.closePath();
  p.c.fillStyle = "#fdf0b8"; p.c.fill();
  p.c.strokeStyle = INK; p.c.lineWidth = 1.8; p.c.stroke();
}
export const STORY_SKY: [string, string, string][] = [["#b9dccb", "#c7a9b4", "#232c5c"], ["#e2edc6", "#f2c79c", "#3d4a80"], ["#f7efbd", "#fbd98f", "#7d80ad"]];

export function cloudCel(p: Pen, face: boolean) {
  const pts: P[] = [[-80, 0], [-96, -18], [-82, -38], [-60, -36], [-52, -62], [-22, -74], [6, -58], [26, -72], [54, -60], [62, -38], [88, -36], [98, -16], [82, 0], [40, 5], [0, 2], [-40, 6]];
  p.shape(pts, face ? "#b9cdd2" : "#fffbea", { crayon: fade(face ? "#eef6f2" : "#dfe8d4", 0.5), lw: 1.9 });
  if (face) {
    for (const x of [-20, 16]) p.ink([[x - 7, -28], [x, -23], [x + 7, -28]], false, 2);
    p.ink([[-7, -15], [-2, -12], [4, -15]], false, 2);
    p.dot(-34, -17, 6, 3.6, fade("#e39a94", 0.7));
    p.dot(30, -17, 6, 3.6, fade("#e39a94", 0.7));
  }
}

function puffTree(p: Pen, tone: string, tall: boolean) {
  p.shape([[-5, 2], [-4, -50], [4, -50], [6, 2]], "#8d6a55");
  if (tall) {
    p.shape([[0, -170], [16, -120], [27, -60], [17, -34], [0, -30], [-17, -34], [-27, -60], [-16, -120]], tone);
    p.ink([[0, -140], [0, -44]], false, 1.2);
    for (let y = -120; y < -46; y += 18) { p.ink([[0, y + 10], [10, y]], false, 1.1); p.ink([[0, y + 14], [-10, y + 4]], false, 1.1); }
  } else {
    p.shape([[-44, -78], [-40, -110], [-14, -130], [18, -128], [42, -106], [44, -74], [26, -50], [-6, -44], [-32, -52]], tone);
    const curl: P[] = Array.from({ length: 16 }, (_, i) => [Math.cos(i * 0.7) * (28 - i * 1.6), -88 + Math.sin(i * 0.7) * (26 - i * 1.5)]);
    p.ink(curl, false, 1.3);
  }
}

function bloomCel(p: Pen, kind: number) {
  if (kind === 0) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      p.oval(Math.cos(a) * 17, Math.sin(a) * 17, 10, 10, "#fffbea", { crayon: fade("#e8dfc0", 0.4), lw: 1.4 });
    }
    p.oval(0, 0, 11, 11, "#f0c556", { lw: 1.6 });
  } else if (kind === 1) {
    p.shape([[-18, -20], [-9, -10], [0, -24], [9, -10], [18, -20], [17, 6], [0, 15], [-17, 6]], "#e08a80", { lw: 1.8 });
  } else {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU - 0.3;
      p.oval(Math.cos(a) * 13, Math.sin(a) * 13, 11, 11, "#b596b8", { lw: 1.4 });
    }
    p.oval(0, 0, 7, 7, "#fdf6e3", { lw: 1.4 });
  }
}

/** Storybook: an ink-and-crayon hillside where the mushrooms have front doors. */
export const createStorybook: SceneFactory = (env) => {
  const c = env.canvas.getContext("2d")!;
  const r = rng(14);
  let w = 0, h = 0, dpr = 1, u = 1, wide = true;
  let land: HTMLCanvasElement;
  let sky: HTMLCanvasElement;
  let skyIn = [-1, -1];
  let paper: HTMLCanvasElement;
  /** Press paper grain into a finished drawing, once, so frames don't have to. */
  function press(k: Ctx) {
    const { width, height } = k.canvas;
    const { cv, c: copy } = layer(width, height);
    copy.drawImage(k.canvas, 0, 0);
    k.save();
    k.setTransform(1, 0, 0, 1, 0, 0);
    k.globalAlpha = 1;
    k.globalCompositeOperation = "multiply";
    k.fillStyle = k.createPattern(paper, "repeat")!;
    k.fillRect(0, 0, width, height);
    k.globalCompositeOperation = "destination-in";
    k.drawImage(cv, 0, 0);
    k.restore();
  }
  let cel: Record<string, Cel> = {};
  let grass: Grass;
  let trees: { x: number; y: number; s: number; k: number; cel: string }[] = [];
  let houses: { x: number; y: number; s: number; cel: string; open: number; puff: number }[] = [];
  let flowers: { x: number; y: number; h: number; kind: number; pop: number; k: number; s: number }[] = [];
  let sprouts: { x: number; y: number; age: number; kind: number }[] = [];
  let clouds: { x: number; y: number; s: number; v: number }[] = [];
  let drops: { x: number; y: number; v: number }[] = [];
  let smoke: { x: number; y: number; age: number }[] = [];
  let flies: Butterfly[] = [];
  let last = 0, dark = skyNow().night > 0.5;
  const foxAt = { x: 0, y: 0, s: 1, look: 0 };
  const snailAt = { x: 0, hide: 0 };
  const hog = { x: 0, y: 0, up: 0, peek: 0 };
  const sun = { x: 0, y: 0, s: 1, wake: 0, spin: 0 };
  const rain = { x: 0, y: 0, s: 1, on: 0 };

  const backY = (x: number) => h * 0.55 - Math.sin((x / w) * 5.1 + 0.4) * h * 0.035 - Math.sin((x / w) * 11) * h * 0.008;
  const midY = (x: number) => h * 0.68 - Math.exp(-Math.pow((x / w - (wide ? 0.66 : 0.62)) / 0.3, 2)) * h * 0.13 + Math.sin((x / w) * 7) * h * 0.008;
  const nearY = (x: number) => h * 0.86 - Math.exp(-Math.pow((x / w - (wide ? 0.2 : 0.2)) / (wide ? 0.24 : 0.45), 2)) * h * (wide ? 0.14 : 0.09);

  function make(bw: number, bh: number, ox: number, oy: number, scale: number, seed: number, draw: (p: Pen) => void): Cel {
    const frames = [0, 1, 2].map((i) => {
      const l = layer(bw * scale, bh * scale, dpr);
      l.c.scale(scale, scale);
      l.c.translate(ox, oy);
      draw(new Pen(l.c, rng(seed * 31 + i * 977)));
      press(l.c);
      return l.cv;
    });
    return { frames, w: bw * scale, h: bh * scale, ox: ox * scale, oy: oy * scale };
  }
  function put(id: string, x: number, y: number, o: { rot?: number; s?: number; flip?: boolean; k?: number; sy?: number } = {}) {
    const q = cel[id];
    const f = q.frames[(Math.floor(last * 4.5 + (o.k ?? 0)) % 3 + 3) % 3];
    c.save();
    c.translate(x, y);
    if (o.rot) c.rotate(o.rot);
    const s = o.s ?? 1;
    c.scale(o.flip ? -s : s, s * (o.sy ?? 1));
    c.drawImage(f, -q.ox, -q.oy, q.w, q.h);
    c.restore();
  }

  function resize(nw: number, nh: number, nd: number) {
    w = nw; h = nh; dpr = nd;
    wide = w / h > 0.95;
    u = clamp(Math.min(w / 1250, h / 830), 0.55, 1.7);
    if (!wide) u = clamp(w / 560, 0.6, 1.3);
    const s = rng(50);

    const grain = layer(220, 220);
    const g = grain.c.createImageData(220, 220);
    for (let i = 0; i < g.data.length; i += 4) {
      const v = 243 + s() * 12 - (s() < 0.015 ? 18 : 0);
      g.data[i] = v; g.data[i + 1] = v; g.data[i + 2] = v - 5; g.data[i + 3] = 255;
    }
    grain.c.putImageData(g, 0, 0);
    paper = grain.cv;

    const m = u, phase = clamp(moonPhase(new Date()), 0.1, 0.9); // thinner than this, the pen fills it in
    cel = {
      fox: make(220, 190, 112, 182, m, 1, (p) => fox(p, false)),
      foxLook: make(220, 190, 112, 182, m, 1, (p) => fox(p, true)),
      snail: make(150, 104, 74, 98, m * 0.85, 4, snail),
      hog: make(110, 76, 55, 70, m, 5, hedgehog),
      sun: make(124, 124, 62, 62, m, 6, (p) => sunFace(p, false)),
      sunUp: make(124, 124, 62, 62, m, 6, (p) => sunFace(p, true)),
      cloud: make(212, 96, 106, 84, m, 7, (p) => cloudCel(p, false)),
      rain: make(212, 96, 106, 84, m, 8, (p) => cloudCel(p, true)),
      moon: make(124, 124, 62, 62, m, 16, (p) => moonFace(p, false, phase)),
      moonUp: make(124, 124, 62, 62, m, 16, (p) => moonFace(p, true, phase)),
      star: make(36, 36, 18, 18, m, 17, starCel),
      ray: make(24, 40, 12, 38, m, 9, (p) => p.shape([[-8, 0], [0, -32], [8, 0]], "#f0b552", { lw: 1.8 })),
      tree0: make(110, 144, 55, 138, m, 10, (p) => puffTree(p, "#7fae78", false)),
      tree1: make(70, 184, 35, 178, m, 11, (p) => puffTree(p, "#5f9474", true)),
      tree2: make(110, 144, 55, 138, m, 12, (p) => puffTree(p, "#d9b55c", false)),
      bloom0: make(64, 64, 32, 32, m, 13, (p) => bloomCel(p, 0)),
      bloom1: make(64, 64, 32, 32, m, 14, (p) => bloomCel(p, 1)),
      bloom2: make(64, 64, 32, 32, m, 15, (p) => bloomCel(p, 2)),
    };
    ["#cf6a55", "#e0a63e", "#7f9f9b"].forEach((cap, i) => {
      cel[`house${i}`] = make(210, 216, 105, 202, m * 0.96, 20 + i, (p) => mushroom(p, cap, false));
      cel[`house${i}o`] = make(210, 216, 105, 202, m * 0.96, 20 + i, (p) => mushroom(p, cap, true));
    });

    // Hills on paper: painted once.
    const l = layer(w, h, dpr);
    const k = l.c;
    const pen = new Pen(k, s, 1);
    const hill = (fn: (x: number) => number, fill: string, crayon: string, lw: number) => {
      const edge = () => { k.beginPath(); k.moveTo(-10, h + 10); for (let x = -10; x <= w + 10; x += 8) k.lineTo(x, fn(x)); k.lineTo(w + 10, h + 10); k.closePath(); };
      k.save();
      edge();
      k.fillStyle = fill;
      k.fill();
      k.clip();
      k.strokeStyle = crayon;
      const n = w * 1.1;
      for (let i = 0; i < n; i++) {
        const x = s() * w * 1.1 - w * 0.05;
        const y = lerp(fn(x), h, Math.pow(s(), 1.3));
        const len = between(s, 14, 46) * u;
        k.lineWidth = between(s, 0.8, 2.8);
        k.globalAlpha = between(s, 0.12, 0.55);
        k.beginPath();
        k.moveTo(x, y);
        k.lineTo(x + len, y - len * 0.42);
        k.stroke();
      }
      k.restore();
      pen.ink(Array.from({ length: Math.ceil(w / 40) + 2 }, (_, i) => [i * 40 - 10, fn(i * 40 - 10) + (noise(i * 2.3) - 0.5) * 3] as P), false, lw);
    };
    hill(backY, "#b5cf9c", "#d9e6b4", 1.7);
    // Far patchwork.
    for (let i = 0; i < 6; i++) {
      const x = w * (0.04 + i * 0.18), y = backY(x) + h * 0.05;
      pen.ink([[x, y], [x + 30 * u, y - 6 * u], [x + 70 * u, y - 4 * u]], false, 1);
      pen.ink([[x + 8 * u, y + 12 * u], [x + 40 * u, y + 5 * u], [x + 86 * u, y + 8 * u]], false, 1);
    }
    hill(midY, "#8fb87c", "#bcd593", 2.1);
    // The path up to the houses.
    const px = w * (wide ? 0.62 : 0.55);
    const path: P[] = [];
    const other: P[] = [];
    for (let i = 0; i <= 8; i++) {
      const p = i / 8;
      const y = lerp(midY(px) + 14 * u, h * 0.93, p);
      const x = px + Math.sin(p * 4.4) * 58 * u * (0.4 + p) + p * w * 0.05;
      const q = lerp(9, 52, p * p) * u;
      path.push([x - q, y]);
      other.unshift([x + q, y]);
    }
    pen.shape([...path, ...other], "#f1e2b4", { crayon: fade("#cfb478", 0.35), lw: 1.7 });
    for (let i = 0; i < 24; i++) {
      const p = s(), y = lerp(midY(px) + 30 * u, h * 0.9, p);
      pen.ink([[px + Math.sin(p * 4.4) * 58 * u * (0.4 + p) + p * w * 0.05 + between(s, -0.6, 0.6) * lerp(9, 46, p * p) * u, y]].flatMap(([x, yy]) => [[x, yy], [x + 7 * u, yy - 1]] as P[]), false, 1.2);
    }
    hill(nearY, "#6d9f6c", "#a4c883", 2.4);
    // Signpost.
    const sx = w * (wide ? 0.45 : 0.86), sy = wide ? midY(w * 0.45) + 58 * u : h * 0.8;
    k.save();
    k.translate(sx, sy);
    k.scale(u, u);
    pen.shape([[-4, 0], [-4, -96], [4, -96], [5, 0]], "#a97b5c");
    pen.shape([[-42, -90], [30, -92], [44, -79], [30, -66], [-42, -67]], "#f1e2b4", { crayon: fade("#cfb478", 0.4) });
    pen.shape([[42, -58], [-30, -60], [-46, -47], [-30, -34], [42, -35]], "#f1e2b4", { crayon: fade("#cfb478", 0.4) });
    k.fillStyle = INK;
    k.textAlign = "center";
    k.font = "17px Itim, cursive";
    k.fillText("outside", -3, -73);
    k.font = "14px Itim, cursive";
    k.fillText("also outside", 3, -42);
    k.restore();
    press(k);
    land = l.cv;
    skyIn = [-1, -1];

    const row = (fn: (x: number) => number, xs: [number, number, string][]) => xs.map(([x, q, id]) => ({ x: x * w, y: fn(x * w) + 5, s: q, k: s() * 9, cel: id }));
    trees = [
      ...row(backY, wide
        ? [[0.04, 0.62, "tree1"], [0.075, 0.5, "tree0"], [0.12, 0.7, "tree1"], [0.29, 0.55, "tree2"], [0.33, 0.62, "tree1"], [0.365, 0.45, "tree0"], [0.93, 0.6, "tree0"], [0.965, 0.72, "tree1"]]
        : [[0.06, 0.8, "tree1"], [0.17, 0.62, "tree0"], [0.27, 0.75, "tree1"], [0.95, 0.7, "tree2"]]),
    ];
    const hx = wide ? [[0.54, 0.72, 2], [0.655, 1, 0], [0.8, 0.84, 1]] : [[0.4, 0.62, 2], [0.62, 0.95, 0], [0.88, 0.72, 1]];
    houses = hx.map(([x, q, i]) => ({ x: x * w, y: midY(x * w) + 12 * u, s: q, cel: `house${i}`, open: 0, puff: s() * 3 }));
    Object.assign(foxAt, { x: w * (wide ? 0.2 : 0.27), y: nearY(w * (wide ? 0.2 : 0.27)) + 18 * u, s: 1 });
    Object.assign(hog, { x: w * (wide ? 0.83 : 0.72), y: h * 0.965 });
    snailAt.x = w * 0.5;
    Object.assign(sun, { x: w * (wide ? 0.15 : 0.2), y: h * (wide ? 0.21 : 0.2), s: wide ? 1.05 : 0.95 });
    Object.assign(rain, { x: w * (wide ? 0.86 : 0.74), y: h * (wide ? 0.24 : 0.27), s: 0.95, on: 0 });
    clouds = [[0.35, 0.13, 0.75, 4], [0.62, 0.22, 0.55, 6], [0.02, 0.36, 0.5, 5]].map(([x, y, q, v]) => ({ x: x * w, y: y * h, s: q, v }));

    const rowH = clamp(h * 0.075, 40, 84);
    const gap = clamp(w / 210, 5, 8);
    grass = new Grass(
      [
        { y: (x) => Math.max(nearY(x) + h * 0.075, h * 0.93) + Math.sin(x * 0.01) * 5, height: rowH * 0.85, gap, width: 8, tones: [["#5c9164", "#9cc47c"], ["#548a60", "#b6d187"]] },
        { y: () => h * 1.02, height: rowH * 1.25, gap: gap * 1.25, width: 12, tones: [["#3f7355", "#78a96f"], ["#386a50", "#8fb97a"]] },
      ],
      w, s,
    );
    const n = Math.round(clamp(w / 105, 5, 15));
    flowers = Array.from({ length: n }, (_, i) => {
      const x = ((i + 0.2 + s() * 0.6) / n) * w;
      return { x, y: h * between(s, 0.965, 1.01), h: rowH * between(s, 1, 1.9), kind: Math.floor(s() * 3), pop: 0, k: s() * 9, s: between(s, 0.62, 1) };
    }).filter((f) => Math.abs(f.x - hog.x) > 60 * u);
    sprouts = [];
    drops = [];
    flies = ["#e8a94e", "#d98a80"].map((col, i) => new Butterfly(r, () => [w * 0.1, h * 0.5, w * 0.9, h * 0.85], col, (9 + i * 2) * Math.max(u, 0.85)));
  }

  function head(f: { x: number; y: number; h: number; k: number }, t: number) {
    const a = (wind(f.x, t) - 0.2) * 0.5 + Math.sin(t * 0.9 + f.k) * 0.05;
    return { x: f.x + Math.sin(a) * f.h, y: f.y - Math.cos(a) * f.h, a };
  }
  function stem(x0: number, y0: number, x1: number, y1: number) {
    c.strokeStyle = INK; c.lineWidth = 5 * u; c.lineCap = "round";
    c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(x0, (y0 + y1) / 2, x1, y1); c.stroke();
    c.strokeStyle = "#6fa56a"; c.lineWidth = 2.4 * u; c.stroke();
  }

  function frame(t: number, dt: number, now: Sky) {
    if (!land) return;
    last = t;
    dark = now.night > 0.5;
    const light = now.warm;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);

    for (const q of clouds) {
      q.x += q.v * dt;
      if (q.x > w + 120 * u) q.x = -120 * u;
      put("cloud", q.x, q.y + Math.sin(t * 0.4 + q.v) * 4, { s: q.s, k: q.v });
    }
    c.strokeStyle = INK; c.lineWidth = 1.8;
    if (!dark) for (let i = 0; i < 3; i++) {
      const x = ((t * 18 + i * 46) % (w + 300)) - 100, y = h * 0.3 + i * 13 + Math.sin(t + i) * 5, f = Math.sin(t * 6 + i) * 5;
      c.beginPath(); c.moveTo(x - 9, y - f); c.quadraticCurveTo(x - 4, y - 5, x, y); c.quadraticCurveTo(x + 4, y - 5, x + 9, y - f); c.stroke();
    }

    // Rain cloud.
    rain.on = Math.max(0, rain.on - dt);
    const rx = rain.x + Math.sin(t * 0.13) * w * 0.03, ry = rain.y + Math.sin(t * 0.6) * 5;
    c.drawImage(land, 0, 0, w, h);
    for (const q of trees) put(q.cel, q.x, q.y, { s: q.s, rot: Math.sin(t * 0.9 + q.k) * 0.018 + (wind(q.x, t) - 0.25) * 0.06, k: q.k });

    // Houses, smoke and the bunting between them.
    for (const q of houses) {
      q.open = Math.max(0, q.open - dt);
      q.puff -= dt;
      if (q.puff < 0 && dt > 0) { q.puff = 1.7; smoke.push({ x: q.x + 45 * u * q.s, y: q.y - 192 * u * q.s * 0.96, age: 0 }); }
    }
    smoke = smoke.filter((q) => (q.age += dt) < 4.5);
    for (const q of smoke) {
      const p = q.age / 4.5, rad = (5 + p * 13) * u;
      const x = q.x + p * p * 46 * u + Math.sin(q.age * 2) * 4, y = q.y - p * 74 * u;
      c.globalAlpha = 1 - p;
      c.strokeStyle = INK; c.lineWidth = 1.6;
      c.beginPath();
      for (let a = 0; a < 5; a += 0.2) c.lineTo(x + Math.cos(a) * rad * (1 - a * 0.12), y + Math.sin(a) * rad * (1 - a * 0.12));
      c.stroke();
      c.globalAlpha = 1;
    }
    const flags = ["#cf6a55", "#fdf6e3", "#e0a63e", "#7f9f9b"];
    for (let i = 0; i < houses.length - 1; i++) {
      const [a, b] = [houses[i], houses[i + 1]];
      // From one cap down to the next, tied on wherever there's a clear run.
      const from = a.s < b.s ? [0, 172] : [76, 130], to = a.s < b.s ? [-78, 126] : [-6, 172];
      const x0 = a.x + from[0] * u * a.s, y0 = a.y - from[1] * u * a.s, x1 = b.x + to[0] * u * b.s, y1 = b.y - to[1] * u * b.s;
      if (x1 - x0 < 24) continue;
      const sag = 24 * u + Math.sin(t * 1.1 + i) * 3;
      const at = (p: number): P => [lerp(x0, x1, p), lerp(y0, y1, p) + Math.sin(p * Math.PI) * sag];
      const count = Math.max(3, Math.round((x1 - x0) / (17 * u)));
      for (let n = 0; n < count; n++) {
        const [fx, fy] = at((n + 0.5) / count);
        const sw = Math.sin(t * 2.4 + n * 0.8) * 4 * u * (0.4 + wind(fx, t));
        c.beginPath(); c.moveTo(fx - 6 * u, fy); c.lineTo(fx + 6 * u, fy); c.lineTo(fx + sw, fy + 15 * u); c.closePath();
        c.fillStyle = flags[n % 4]; c.fill();
        c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke();
      }
      c.beginPath();
      for (let p = 0; p <= 1.001; p += 0.1) c.lineTo(...at(p));
      c.stroke();
    }
    houses.forEach((q, i) => {
      put(q.open > 0 ? `${q.cel}o` : q.cel, q.x, q.y, { s: q.s, k: i, rot: q.open > 0 ? Math.sin(q.open * 18) * 0.012 : 0 });
    });

    if (rain.on > 0 && dt > 0)
      for (let i = 0; i < 2; i++) drops.push({ x: rx + between(r, -72, 72) * u, y: ry + 4, v: between(r, 330, 430) * u });
    c.strokeStyle = "#6d9db0"; c.lineWidth = 2.2; c.lineCap = "round";
    drops = drops.filter((d) => {
      d.y += d.v * dt;
      d.x -= d.v * dt * 0.08;
      const floor = midY(d.x) + 26 * u;
      if (d.y > floor) {
        if (r() < 0.09 && sprouts.length < 26) sprouts.push({ x: d.x, y: floor + r() * 30 * u, age: 0, kind: Math.floor(r() * 3) });
        return false;
      }
      c.beginPath(); c.moveTo(d.x, d.y); c.lineTo(d.x + 2, d.y - 12 * u); c.stroke();
      return true;
    });
    put("rain", rx, ry, { s: rain.s, rot: rain.on > 0 ? Math.sin(t * 11) * 0.025 : 0 });
    // Whatever the rain grew.
    for (const q of sprouts) {
      q.age += dt;
      const p = clamp(q.age / 1.3);
      const e = 1 - Math.pow(1 - p, 3) * Math.cos(p * 9);
      stem(q.x, q.y, q.x + Math.sin(t + q.x) * 2, q.y - 24 * u * e);
      put(`bloom${q.kind}`, q.x + Math.sin(t + q.x) * 2, q.y - 24 * u * e, { s: 0.42 * e, k: q.x });
    }

    // The snail is commuting. No rush.
    snailAt.hide = Math.max(0, snailAt.hide - dt);
    if (snailAt.hide === 0) snailAt.x += dt * 3.2 * u;
    if (snailAt.x > w + 80 * u) snailAt.x = -80 * u;
    const inch = Math.sin(t * 2.2) * 0.02;
    put("snail", snailAt.x, snailY(), { s: 1 + inch, sy: snailAt.hide > 0 ? 0.82 + Math.sin(snailAt.hide * 9) * 0.03 : 1 - inch * 2 });

    foxAt.look = Math.max(0, foxAt.look - dt);
    put(foxAt.look > 0 ? "foxLook" : "fox", foxAt.x, foxAt.y, { sy: 1 + Math.sin(t * 1.4) * 0.008, rot: foxAt.look > 0 ? Math.sin(foxAt.look * 5) * 0.02 : 0 });

    grass.update(t, dt);
    hog.up = Math.max(0, hog.up - dt);
    grass.draw(c, 0, fade(INK, 0.45));
    c.fillStyle = vgrad(c, h * 0.925, h, [[0, fade("#5c9164", 0)], [0.3, "#548a60"], [1, "#386a50"]]);
    c.fillRect(0, h * 0.925, w, h);
    const want = hog.up > 0 ? 1.15 : 0.62 + Math.sin(t * 0.7) * 0.07;
    hog.peek += (want - hog.peek) * Math.min(1, dt * 8 || 1);
    put("hog", hog.x, hog.y + (1 - hog.peek) * 50 * u, { rot: Math.sin(t * 2) * 0.03 });
    if (!dark) for (const b of flies) { b.update(t, dt); b.draw(c, t, "#fdf6e3"); }
    for (const f of flowers) {
      f.pop = Math.max(0, f.pop - dt);
      const q = head(f, t);
      stem(f.x, f.y, q.x, q.y);
      put(`bloom${f.kind}`, q.x, q.y, { s: f.s * (1 + Math.sin(f.pop * 14) * f.pop * 0.25), rot: q.a + f.pop * f.pop * 4, k: f.k });
    }
    grass.draw(c, 1, fade(INK, 0.6));

    darken(c, w, h, now.night * 0.56, "#1b2456");
    for (const q of houses) {
      const lit = Math.max(now.dusk, q.open > 0 ? 0.6 : 0);
      if (lit > 0.1) glow(c, q.x, q.y - 69 * u * q.s, lerp(46, 70, now.night) * u * q.s, "#ffe48a", lit * 0.9);
    }
    fireflies(c, w, h * 0.7, h * 0.94, t, now.night, u);
    behind(c, () => overhead(t, dt, now));
    if (light > 0.02) {
      c.globalCompositeOperation = "multiply";
      c.fillStyle = fade("#f0b98a", 0.42 * light);
      c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = "source-over";
    }
  }
  function overhead(t: number, dt: number, now: Sky) {
    sun.wake = Math.max(0, sun.wake - dt);
    sun.spin += dt * (0.05 + (sun.wake > 0 ? 1.4 * Math.min(1, sun.wake) : 0));
    const path = { w, hz: h * 0.54, from: wide ? 0.06 : 0.1, to: wide ? 0.5 : 0.62, low: 0.96, high: 0.36 };
    const up = sun.wake > 0 ? "Up" : "";
    const moon = place(now.moon, path), day = place(now.sun, path);
    Object.assign(sun, dark ? moon : day);
    if (now.night > 0) {
      c.globalAlpha = Math.min(1, now.night * 3);
      put(`moon${up}`, moon.x, moon.y, { s: sun.s, rot: Math.sin(t * 0.5) * 0.05 + (sun.wake > 0 ? Math.sin(t * 9) * 0.06 : 0) });
      c.globalAlpha = 1;
      glow(c, moon.x, moon.y, 230 * u, "#fff4cf", 0.42 * now.night);
      for (const [x, y, size, k] of STARS.slice(0, 46))
        put("star", x * w, y * h * 0.52, { s: now.night * (0.3 + size * 0.24) * (1 + Math.sin(t * 1.5 + k * 5) * 0.12), rot: k + Math.sin(t * 0.4 + k) * 0.2, k });
    }
    if (now.sun.up > -0.35) {
      put(`sun${up}`, day.x, day.y, { s: sun.s, rot: Math.sin(t * 0.5) * 0.05 });
      // Rays that turn like a slow clock.
      for (let i = 0; i < 12; i++) {
        const a = sun.spin + (i / 12) * TAU;
        const d = (66 + Math.sin(t * 1.6 + i * 2) * 3) * u * sun.s;
        put("ray", day.x + Math.sin(a) * d, day.y - Math.cos(a) * d, { rot: a, s: sun.s * (i % 2 ? 0.72 : 1), k: i });
      }
      glow(c, day.x, day.y, 210 * u, "#fff4bf", 0.75);
    }
    if (Math.abs(now.dusk - skyIn[0]) + Math.abs(now.night - skyIn[1]) > 0.015) {
      skyIn = [now.dusk, now.night];
      const q = layer(w, h * 0.72, dpr);
      q.c.fillStyle = vgrad(q.c, 0, h * 0.62, STORY_SKY.map(([a, b, d], i) => [[0, 0.6, 1][i], hue(a, b, d, now)]));
      q.c.fillRect(0, 0, w, h);
      press(q.c);
      sky = q.cv;
    }
    c.drawImage(sky, 0, 0, w, h * 0.72);
  }
  const snailY = () => Math.max(nearY(snailAt.x) + 8 * u, h * (wide ? 0.845 : 0.83));

  return {
    resize,
    frame,
    pointer(p) {
      grass?.pointer(p);
      if (p && !dark) for (const b of flies) if (Math.hypot(b.x - p.x, b.y - p.y) < 50 && b.flee(p.x, p.y)) env.discover("butterfly", b.x, b.y);
    },
    spots(): Spot[] {
      return [
        { id: "fox", label: "Interrupt the fox", x: foxAt.x, y: foxAt.y - 88 * u, r: 78 * u },
        ...houses.map((q, i) => ({ id: `house-${i}`, label: "Knock on a mushroom", x: q.x, y: q.y - 80 * u * q.s, r: 74 * u * q.s })),
        { id: "snail", label: "Greet the snail", x: snailAt.x, y: snailY() - 34 * u, r: Math.max(26, 46 * u) },
        { id: dark ? "moon" : "sun", label: dark ? "Wake the moon" : "Wake the sun", x: sun.x, y: sun.y, r: 74 * u },
        { id: "raincloud", label: "Squeeze the rain cloud", x: rain.x, y: rain.y - 30 * u, r: 84 * u },
        { id: "hedgehog", label: "Look in the grass", x: hog.x, y: hog.y - 26 * u, r: Math.max(28, 44 * u) },
        ...flowers.map((f, i) => ({ id: `flower-${i}`, label: "Touch a flower", ...head(f, last), r: Math.max(22, 26 * u) })),
      ];
    },
    poke(id, x, y) {
      const [kind, n] = id.split("-");
      if (kind === "fox") { foxAt.look = 3; env.sound("rustle"); }
      if (kind === "house") { houses[+n].open = 3.4; env.sound("knock"); }
      if (kind === "snail") { snailAt.hide = 2.4; env.sound("blip"); }
      if (kind === "sun" || kind === "moon") { sun.wake = 3.5; env.sound("chime"); }
      if (kind === "raincloud") { rain.on = 6; env.sound("rain"); }
      if (kind === "hedgehog") { hog.up = 3; env.sound("chirp"); }
      if (kind === "flower") { flowers[+n].pop = 1; env.sound("chime"); }
      env.discover(kind, x, y);
    },
    tap(x, y) { grass.impulse(x, y); env.sound("rustle"); },
    dispose() {},
  };
};
