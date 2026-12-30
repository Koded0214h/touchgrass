import { type Ctx, TAU, clamp } from "@/scenes/util";
import type { FighterId } from "./fighters";
import { type Ink, LINE, type Look, type P, type Pose, about, bandage, bend, eyeX } from "./ink";
import type { Body } from "./sim";

type Draw = (c: Ctx, ink: Ink, q: Pose, look: Look, t: number, b: Body) => void;

function eye(c: Ctx, ink: Ink, x: number, y: number, r: number, look: Look, t: number, inner: 1 | -1, brow = LINE) {
  ink.fill("#fffdf4", () => c.arc(x, y, r, 0, TAU), 5);
  if (look === "out" || look === "ouch") return ink.line(LINE, r * 0.28, () => eyeX(c, x, y, r * 0.42));
  if (look === "dizzy") return ink.line(LINE, 3, () => { for (let i = 0; i < 22; i++) c.lineTo(x + Math.cos(i * 0.6 + t * 9) * i * r * 0.03, y + Math.sin(i * 0.6 + t * 9) * i * r * 0.03); });
  if (look === "glee") return ink.line(LINE, r * 0.28, () => c.arc(x, y - r * 0.25, r * 0.48, 0.2, Math.PI - 0.2));
  const up = look === "sorry" ? r * 0.3 : 0;
  ink.fill(LINE, () => c.arc(x + r * 0.34, y + up, r * 0.44, 0, TAU), 0);
  ink.fill("#ffffff", () => c.arc(x + r * 0.5, y + up + r * 0.2, r * 0.14, 0, TAU), 0);
  const tilt = (look === "sorry" ? -0.35 : look === "strain" ? 0.5 : 0.26) * r * inner;
  ink.line(brow, r * 0.32, () => { c.moveTo(x - r * 0.95, y + r * 1.2 + tilt); c.lineTo(x + r * 0.95, y + r * 1.2 - tilt); });
}
function mouth(c: Ctx, ink: Ink, x: number, y: number, s: number, look: Look) {
  if (look === "ouch" || look === "dizzy") ink.fill("#5b1a18", () => c.ellipse(x, y, s * 0.6, s * 0.7, 0, 0, TAU), 4.5);
  else if (look === "glee") ink.fill("#5b1a18", () => { c.moveTo(x - s, y + s * 0.3); c.quadraticCurveTo(x, y - s * 1.5, x + s, y + s * 0.3); c.closePath(); }, 4.5);
  else if (look === "strain") ink.fill("#fffdf4", () => c.roundRect(x - s * 0.85, y - s * 0.35, s * 1.7, s * 0.7, s * 0.3), 4.5);
  else if (look === "sorry" || look === "out") ink.line(LINE, 4.5, () => c.arc(x, y - s * 0.6, s * 0.7, 0.5, Math.PI - 0.5));
  else ink.line(LINE, 4.5, () => c.arc(x, y + s * 0.5, s * 0.8, Math.PI + 0.4, TAU - 0.4));
}
/** A tube arm with a round glove. */
function boxer(c: Ctx, ink: Ink, sh: P, hand: P, col: string, glove: string, w = 15, r = 19, len = 50) {
  const el = bend(sh, hand, len, len, -1);
  ink.tube(col, [sh, el, hand], w);
  ink.fill(glove, () => c.arc(hand[0], hand[1], r, 0, TAU));
  const a = Math.atan2(hand[1] - el[1], hand[0] - el[0]);
  ink.line(LINE, 3.5, () => { for (const k of [-0.35, 0.35]) { c.moveTo(hand[0] + Math.cos(a + k) * r * 0.45, hand[1] + Math.sin(a + k) * r * 0.45); c.lineTo(hand[0] + Math.cos(a + k * 0.8) * r * 0.9, hand[1] + Math.sin(a + k * 0.8) * r * 0.9); } });
}
function leg(c: Ctx, ink: Ink, h: P, foot: P, col: string, shoe: string, w = 15, len = 34) {
  const f: P = [foot[0], foot[1] + 9];
  ink.tube(col, [h, bend(h, f, len, len, 1), f], w);
  ink.fill(shoe, () => { c.moveTo(foot[0] - 14, foot[1]); c.lineTo(foot[0] - 13, foot[1] + 15); c.quadraticCurveTo(foot[0] + 26, foot[1] + 20, foot[0] + 27, foot[1]); c.closePath(); }, 5);
}
/** Run something in the body's own frame: origin at a point on it, leaning with it. */
function within(c: Ctx, at: P, turn: number, f: () => void) {
  c.save();
  c.translate(at[0], at[1]);
  c.rotate(turn);
  f();
  c.restore();
}
export const spark = (c: Ctx, r: number, k = 0.34) => {
  c.moveTo(0, r);
  c.quadraticCurveTo(r * k, r * k, r, 0);
  c.quadraticCurveTo(r * k, -r * k, 0, -r);
  c.quadraticCurveTo(-r * k, -r * k, -r, 0);
  c.quadraticCurveTo(-r * k, r * k, 0, r);
};

/** Two heads that have never agreed. */
const gemini: Draw = (c, ink, q, look, t, b) => {
  const hip = 58 - q.crouch * 0.8;
  const at = (x: number, y: number) => about(x, y - q.crouch, hip, q.lean);
  boxer(c, ink, at(-30, 122), q.hb, "#9a5fe0", "#f3a6e0");
  leg(c, ink, at(-15, 62), q.fb, "#3b3f9e", "#f3a6e0");
  leg(c, ink, at(15, 62), q.ff, "#4d52c4", "#8fd0ff");
  within(c, at(0, 60), -q.lean, () => {
    // Heads first, so the necks tuck into the collar.
    const one = (x: number, y: number, r: number, col: string, dark: string, phase: number, mood: Look, inner: 1 | -1) =>
      within(c, [x, y + Math.sin(t * 6 + phase) * 3], -q.nod * 0.8 + Math.sin(t * 3 + phase) * 0.08, () => {
        ink.tube(dark, [[0, -r * 0.6], [-x * 0.4, -r - 22]], 13);
        ink.fill(col, () => spark(c, r * 1.2, 0.36));
        ink.tone("#ffffff66", () => c.ellipse(-r * 0.2, r * 0.5, r * 0.12, r * 0.22, 0.5, 0, TAU));
        eye(c, ink, -r * 0.18, r * 0.06, r * 0.21, mood, t, inner);
        eye(c, ink, r * 0.3, r * 0.06, r * 0.21, mood, t, -inner as 1 | -1);
        mouth(c, ink, r * 0.1, -r * 0.35, r * 0.24, mood);
      });
    one(-34, 130, 52, "#b783f5", "#8b52cf", 2, look === "set" ? "sorry" : look, 1);
    one(34, 122, 56, "#5a9bff", "#3568cf", 0, look, 1);
    ink.fill("#5a5fe6", () => { c.moveTo(-28, -4); c.lineTo(28, -4); c.quadraticCurveTo(50, 40, 40, 72); c.quadraticCurveTo(0, 92, -40, 72); c.quadraticCurveTo(-50, 40, -28, -4); });
    ink.tone("#8d57dd", () => { c.moveTo(-26, -1); c.lineTo(0, -1); c.lineTo(0, 79); c.quadraticCurveTo(-24, 80, -37, 70); c.quadraticCurveTo(-46, 40, -26, -1); });
    ink.line(LINE, 4, () => { c.moveTo(0, -2); c.lineTo(0, 80); });
    if (b.hp < 40) bandage(c, ink, 20, 40, 0.5);
  });
  boxer(c, ink, at(34, 122), q.hf, "#4f8df7", "#8fd0ff");
};

/** On fire, mostly on purpose. */
const grokk: Draw = (c, ink, q, look, t, b) => {
  const hip = 60 - q.crouch * 0.8;
  const at = (x: number, y: number) => about(x, y - q.crouch, hip, q.lean);
  boxer(c, ink, at(-42, 126), q.hb, "#2c2a36", "#a81f35", 21, 21);
  leg(c, ink, at(-17, 64), q.fb, "#2c2a36", "#a81f35", 19);
  leg(c, ink, at(17, 64), q.ff, "#3c3948", "#e23b52", 19);
  within(c, at(0, 60), -q.lean, () => {
    ink.fill("#3c3948", () => { c.moveTo(-30, -6); c.lineTo(30, -6); c.lineTo(56, 66); c.lineTo(38, 84); c.lineTo(-38, 84); c.lineTo(-56, 66); c.closePath(); });
    ink.tone("#292733", () => { c.moveTo(-28, -3); c.lineTo(-4, -3); c.lineTo(-20, 81); c.lineTo(-36, 81); c.lineTo(-52, 65); c.closePath(); });
    ink.fill("#f4efe4", () => { c.moveTo(-6, 84); c.lineTo(10, 26); c.lineTo(30, 84); c.closePath(); }, 5);
    ink.line("#e23b52", 6, () => { c.moveTo(12, 24); c.lineTo(12, -3); });
    // Studs.
    for (const x of [-46, -32, 40, 52]) ink.fill("#d9dde6", () => { c.moveTo(x - 7, 78 - Math.abs(x) * 0.12); c.lineTo(x, 98 - Math.abs(x) * 0.1); c.lineTo(x + 7, 78 - Math.abs(x) * 0.12); c.closePath(); }, 4);
    within(c, [6, 92], -q.nod * 0.7 + q.lean * 0.4, () => {
      const hot = look === "out" ? 0.25 : look === "strain" ? 1.5 : 1;
      for (const [k, col] of [[1, "#ff5a2e"], [0.62, "#ffc933"]] as const)
        ink.fill(col, () => {
          c.moveTo(-34, 46);
          for (let i = 0; i < 6; i++) {
            const x = -34 + i * 14;
            const tip = 62 + (34 + Math.sin(t * 17 + i * 2.1) * 9 + (i % 2) * 14) * k * hot;
            c.quadraticCurveTo(x - 6, tip - 18, x - 4 - q.lean * 14, tip);
            c.quadraticCurveTo(x + 10, tip - 24, x + 14, 60);
          }
          c.lineTo(42, 44);
          c.closePath();
        }, k === 1 ? 6 : 0);
      ink.fill("#3c3948", () => { c.moveTo(-34, 58); c.lineTo(-38, 16); c.lineTo(-20, -8); c.lineTo(26, -10); c.lineTo(44, 14); c.lineTo(42, 58); c.closePath(); });
      ink.tone("#292733", () => { c.moveTo(-31, 55); c.lineTo(-35, 17); c.lineTo(-19, -5); c.lineTo(-6, -6); c.lineTo(-16, 55); c.closePath(); });
      if (look === "out" || look === "ouch" || look === "dizzy") for (const x of [-4, 25]) eye(c, ink, x, 34, 12, look, t, 1);
      else for (const [x, s] of [[-4, 1], [26, -1]]) {
        const y = 34, h = look === "sorry" ? 9 : look === "glee" ? 4 : 7;
        ink.fill("#fffdf4", () => { c.moveTo(x - 13, y + h * s * 0.9); c.lineTo(x + 13, y - h * s * 0.9); c.quadraticCurveTo(x + 8 * s, y - 15, x - 10 * s, y - 8); c.closePath(); }, 4);
        ink.fill("#e23b52", () => c.arc(x + 4, y - 5, 4.5, 0, TAU), 0);
      }
      if (look === "set" || look === "glee" || look === "strain") {
        // Every tooth is a separate opinion.
        ink.fill("#fffdf4", () => { c.moveTo(-8, 8); for (let i = 0; i < 5; i++) { c.lineTo(-3 + i * 9, 1); c.lineTo(1 + i * 9, 9); } c.lineTo(38, 14); c.quadraticCurveTo(20, -12, -8, 8); }, 4);
      } else mouth(c, ink, 14, 4, 13, look);
      if (b.hp < 40) bandage(c, ink, -22, 24, 0.5);
    });
  });
  boxer(c, ink, at(44, 126), q.hf, "#3c3948", "#e23b52", 21, 22);
};

/** A whale who was asleep a minute ago. */
const deep: Draw = (c, ink, q, look, t, b) => {
  const hip = 50 - q.crouch * 0.8;
  const at = (x: number, y: number) => about(x, y - q.crouch, hip, q.lean);
  const BLUE = "#4682f2", DARK = "#2a59bd";
  boxer(c, ink, at(-44, 108), q.hb, DARK, DARK, 19, 17, 46);
  leg(c, ink, at(-20, 52), q.fb, DARK, "#f0b7c8", 17, 28);
  leg(c, ink, at(22, 52), q.ff, BLUE, "#ffd3df", 17, 28);
  within(c, at(0, 104), -q.lean, () => {
    const wag = Math.sin(t * 5) * 8 + b.vx * b.face * 0.02;
    ink.fill(BLUE, () => { c.moveTo(-46, -26); c.quadraticCurveTo(-92, -22, -98, 14 + wag); c.quadraticCurveTo(-126, 12 + wag, -132, 40 + wag); c.quadraticCurveTo(-108, 40 + wag, -96, 30 + wag); c.quadraticCurveTo(-92, 48 + wag, -72, 54 + wag); c.quadraticCurveTo(-68, 28 + wag, -82, 14 + wag); c.quadraticCurveTo(-74, 0, -42, 4); });
    ink.fill(BLUE, () => { c.moveTo(-64, 0); c.bezierCurveTo(-66, 52, -30, 72, 8, 70); c.bezierCurveTo(52, 68, 76, 40, 74, 4); c.bezierCurveTo(72, -40, 40, -56, 4, -56); c.bezierCurveTo(-40, -56, -62, -34, -64, 0); });
    ink.tone("#e6f0ff", () => { c.moveTo(71, -2); c.bezierCurveTo(66, -40, 38, -53, 4, -53); c.bezierCurveTo(-20, -53, -36, -46, -46, -34); c.bezierCurveTo(-10, -34, 30, -22, 71, -2); });
    ink.line("#a9c2ec", 3.5, () => { for (const x of [-14, 8, 30]) { c.moveTo(x, -34 + (x + 14) * 0.12); c.quadraticCurveTo(x + 2, -44, x - 2, -50); } });
    ink.tone("#8fb6ff", () => c.ellipse(-26, 44, 18, 8, 0.6, 0, TAU));
    for (const [x, i] of [[14, 1], [48, -1]] as const) {
      eye(c, ink, x, 18, 14, look, t, i);
      // Heavy lids.
      if (look === "set" || look === "sorry") ink.fill(BLUE, () => { c.arc(x, 18, 14, look === "sorry" ? -0.25 : 0.05, Math.PI + (look === "sorry" ? 0.25 : -0.05)); c.closePath(); }, 4.5);
    }
    ink.line(LINE, 5, () => { c.moveTo(22, -10); if (look === "glee") c.quadraticCurveTo(44, -26, 66, -4); else if (look === "ouch" || look === "dizzy" || look === "sorry") c.quadraticCurveTo(44, 0, 64, -14); else c.quadraticCurveTo(44, -18, 68, -8); });
    if (b.hp < 40) bandage(c, ink, -34, 18, 0.5);
    within(c, [-6, 62], -q.nod * 0.5, () => {
      const flop = Math.sin(t * 4) * 5 - b.vx * b.face * 0.03;
      ink.fill("#f7d96b", () => { c.moveTo(-34, 0); c.quadraticCurveTo(-26, 52, -62 + flop, 46); c.quadraticCurveTo(6, 78, 34, 8); c.closePath(); });
      ink.tone("#e3b93e", () => { c.moveTo(-22, 26); c.quadraticCurveTo(-10, 40, 22, 34); c.lineTo(28, 22); c.quadraticCurveTo(-4, 28, -22, 14); });
      ink.fill("#fffdf4", () => c.arc(-68 + flop, 42, 12, 0, TAU), 5);
      ink.fill("#fffdf4", () => c.roundRect(-42, -8, 84, 17, 8), 5);
    });
  });
  boxer(c, ink, at(46, 100), q.hf, BLUE, BLUE, 19, 18, 46);
};

/** Free, fluffy and available everywhere. */
const llama: Draw = (c, ink, q, look, t, b) => {
  const hip = 62 - q.crouch * 0.8;
  const at = (x: number, y: number) => about(x, y - q.crouch, hip, q.lean);
  const WOOL = "#fbeed3", TAN = "#e2b878", DARK = "#c4955a", HOOF = "#4a3a34";
  boxer(c, ink, at(-32, 112), q.hb, DARK, HOOF, 16, 15);
  leg(c, ink, at(-18, 66), q.fb, DARK, HOOF, 16);
  leg(c, ink, at(16, 66), q.ff, TAN, HOOF, 16);
  within(c, at(0, 62), -q.lean, () => {
    ink.line(LINE, 21, () => { c.moveTo(-44, 26); c.lineTo(-58, 40 + Math.sin(t * 9) * 6); });
    ink.line(WOOL, 11, () => { c.moveTo(-44, 26); c.lineTo(-58, 40 + Math.sin(t * 9) * 6); });
    const puffs = [[-34, 14, 22], [-38, 40, 22], [-18, 62, 22], [12, 66, 22], [34, 46, 22], [36, 20, 21], [14, 2, 21], [-12, 0, 21]];
    ink.fill(WOOL, () => { for (const [x, y, r] of puffs) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); } }, 11);
    ink.tone(WOOL, () => { for (const [x, y, r] of puffs) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); } c.rect(-34, 4, 68, 60); });
    ink.line("#e4cfa3", 4, () => { for (const [x, y] of [[-20, 40], [6, 24], [20, 48]]) { c.moveTo(x + 9, y); c.arc(x, y, 9, 0, 3.4); } });
    const sway = -q.nod * 26 - b.vx * b.face * 0.02;
    const hx = 26 + sway, hy = 134;
    ink.tube(WOOL, [[14, 62], [16 + sway * 0.4, 96], [hx - 6, hy - 4]], 28);
    // Red bandana, for the cause.
    ink.fill("#e2463c", () => { c.moveTo(-8, 78); c.quadraticCurveTo(16, 64, 40, 80); c.lineTo(38, 92); c.quadraticCurveTo(14, 80, -6, 92); c.closePath(); }, 5);
    ink.fill("#e2463c", () => { c.moveTo(-2, 82); c.lineTo(-30, 74 + Math.sin(t * 8) * 5); c.lineTo(-26, 90 + Math.sin(t * 8) * 5); c.closePath(); }, 5);
    within(c, [hx, hy], -q.nod * 0.6 + q.lean * 0.5, () => {
      for (const x of [-20, 0]) ink.fill(x ? DARK : TAN, () => c.ellipse(x - 2, 42, 7, 21, 0.22 + (look === "ouch" ? 0.7 : 0), 0, TAU), 5);
      ink.fill(TAN, () => { c.moveTo(-26, 6); c.quadraticCurveTo(-26, 34, 2, 32); c.quadraticCurveTo(24, 30, 32, 16); c.quadraticCurveTo(58, 14, 56, -4); c.quadraticCurveTo(52, -20, 26, -18); c.quadraticCurveTo(-24, -20, -26, 6); });
      ink.tone("#f3dcb4", () => { c.moveTo(34, 12); c.quadraticCurveTo(54, 11, 53, -4); c.quadraticCurveTo(50, -16, 28, -15); c.quadraticCurveTo(24, 0, 34, 12); });
      ink.fill(LINE, () => c.ellipse(49, 3, 3, 2, 0, 0, TAU), 0);
      for (const [x, y, r] of [[-20, 28, 13], [-6, 36, 14], [8, 31, 11]]) ink.fill(WOOL, () => c.arc(x, y, r, 0, TAU), 5);
      ink.tone(WOOL, () => { c.arc(-20, 27, 12, 0, TAU); c.arc(-6, 34, 13, 0, TAU); });
      eye(c, ink, 10, 11, 10.5, look, t, 1);
      if (look === "ouch" || look === "dizzy" || look === "strain") ink.fill("#5b1a18", () => c.ellipse(38, -10, 9, 7, 0, 0, TAU), 4);
      else ink.line(LINE, 4, () => { c.moveTo(24, -7); c.quadraticCurveTo(38, look === "sorry" ? -2 : -14, 52, look === "glee" ? 0 : -7); });
      if (b.hp < 40) bandage(c, ink, -12, 4, 0.5);
    });
  });
  boxer(c, ink, at(32, 112), q.hf, TAN, HOOF, 16, 15);
};

/** Weather with opinions about lunch. */
const mistral: Draw = (c, ink, q, look, t, b) => {
  const at = (x: number, y: number) => about(x, y - q.crouch, 20, q.lean);
  const rows = 6;
  const glove = (h: P, col: string) => {
    ink.fill(col, () => c.arc(h[0], h[1], 18, 0, TAU));
    ink.line(LINE, 3.5, () => { for (const y of [-5, 5]) { c.moveTo(h[0] + 6, h[1] + y); c.lineTo(h[0] + 16, h[1] + y); } });
  };
  glove(q.hb, "#d6dbe6");
  const [fx] = q.ff, [bx] = q.fb;
  for (let i = 0; i < rows; i++) {
    const p = i / (rows - 1);
    const [x, y] = at(Math.sin(t * 9 - i * 0.9) * (9 - p * 6) + ((fx + bx) / 2) * (1 - p), 10 + p * 112);
    const rx = 15 + p * p * 20 + p * 24, ry = 12 + p * 10;
    ink.fill(i % 2 ? "#7ad9ee" : "#45bfdc", () => c.ellipse(x, y, rx, ry, -q.lean * 0.6, 0, TAU));
    ink.line("#d4f6ff", 4, () => { const a = t * 11 + i; c.ellipse(x, y, rx * 0.72, ry * 0.55, -q.lean * 0.6, a, a + 1.5); });
  }
  within(c, at(4, 140), -q.lean - q.nod * 0.5, () => {
    ink.fill("#7ad9ee", () => c.ellipse(0, 0, 58, 42, 0, 0, TAU));
    ink.tone("#c5f2fc", () => c.ellipse(-26, 20, 14, 7, 0.5, 0, TAU));
    eye(c, ink, 4, 12, 13, look, t, 1);
    eye(c, ink, 36, 12, 13, look, t, -1);
    if (look === "ouch" || look === "dizzy" || look === "glee") mouth(c, ink, 20, -23, 12, look);
    // The moustache does most of the talking.
    const tw = Math.sin(t * 6) * 2;
    ink.fill(LINE, () => { c.moveTo(20, -5); c.quadraticCurveTo(34, 0, 40, -10); c.quadraticCurveTo(50, -18, 58, -4 + tw); c.quadraticCurveTo(54, -26, 38, -22); c.quadraticCurveTo(26, -20, 20, -12); c.quadraticCurveTo(14, -20, 2, -22); c.quadraticCurveTo(-14, -26, -18, -4 + tw); c.quadraticCurveTo(-10, -18, 0, -10); c.quadraticCurveTo(6, 0, 20, -5); }, 2);
    if (b.hp < 40) bandage(c, ink, -32, 2, 0.5);
    within(c, [-4, 36], 0.14, () => {
      ink.fill("#d8384a", () => { c.moveTo(-46, -4); c.bezierCurveTo(-68, 32, 30, 44, 50, 10); c.quadraticCurveTo(54, -2, 38, -4); c.closePath(); });
      ink.tone("#f0697a", () => c.ellipse(-22, 17, 16, 5, 0.3, 0, TAU));
      ink.line(LINE, 6, () => { c.moveTo(-8, 28); c.lineTo(-5, 38); });
    });
  });
  glove(q.hf, "#ffffff");
};

/** Retired in 2007. Came back angry. */
const clip: Draw = (c, ink, q, look, t, b) => {
  const hip = 56 - q.crouch * 0.8;
  const at = (x: number, y: number) => about(x, y - q.crouch, hip, q.lean);
  const WIRE = "#b9c3d6", DIM = "#8793ab";
  boxer(c, ink, at(-26, 112), q.hb, DIM, "#cfd4df", 8, 18);
  leg(c, ink, at(-14, 58), q.fb, DIM, "#6b4632", 8, 30);
  leg(c, ink, at(14, 58), q.ff, WIRE, "#8a5a3c", 8, 30);
  within(c, at(0, 56), -q.lean, () => {
    const wire: P[] = [[8, 26]];
    const arc = (x: number, y: number, r: number, a: number, e: number) => { for (let i = 0; i <= 10; i++) wire.push([x + Math.cos(a + ((e - a) * i) / 10) * r, y + Math.sin(a + ((e - a) * i) / 10) * r]); };
    const sway = -q.nod * 14;
    arc(-6 + sway * 0.6, 96, 15, 0, Math.PI);
    arc(4, 18, 25, Math.PI, TAU);
    arc(-3 + sway, 124, 33, 0, Math.PI);
    wire.push([-36, 34]);
    // Springy wire, bent into shape.
    ink.tube(WIRE, wire, 11);
    ink.line("#eef2fa", 3, () => { wire.forEach(([x, y], i) => (i ? c.lineTo(x - 1.5, y + 1.5) : c.moveTo(x, y))); });
    const w = Math.sin(t * 9) * 7 + b.vx * b.face * 0.02;
    ink.fill("#d8384a", () => { c.moveTo(-34, 76); c.quadraticCurveTo(-62, 84 + w, -92, 70 - w); c.lineTo(-88, 54 - w); c.quadraticCurveTo(-58, 66 + w, -32, 58); c.closePath(); }, 5);
    ink.fill("#d8384a", () => c.roundRect(-42, 56, 80, 22, 10), 5);
    within(c, [sway, 122], -q.nod * 0.5, () => {
      eye(c, ink, -12, 0, 19, look, t, 1);
      eye(c, ink, 26, 2, 21, look, t, -1);
      mouth(c, ink, 10, -32, 11, look);
      // Pilot's licence pending.
      ink.fill("#8a5a3c", () => { c.moveTo(-44, 14); c.quadraticCurveTo(-46, 58, 4, 60); c.quadraticCurveTo(52, 58, 50, 16); c.quadraticCurveTo(30, 34, 4, 32); c.quadraticCurveTo(-24, 34, -44, 14); });
      ink.fill("#8a5a3c", () => c.ellipse(-42, 0, 9, 20, 0.1, 0, TAU), 5);
      for (const x of [-8, 24]) {
        ink.fill("#e8c25a", () => c.ellipse(x, 44, 17, 12, 0, 0, TAU), 5);
        ink.fill("#a9e4ff", () => c.ellipse(x, 44, 10, 6.5, 0, 0, TAU), 3);
      }
      if (b.hp < 40) bandage(c, ink, -34, 24, 0.5);
    });
  });
  boxer(c, ink, at(26, 112), q.hf, WIRE, "#ffffff", 8, 19);
};

/** A crab in a bow tie. All claws and good intentions. */
const clawed: Draw = (c, ink, q, look, t, b) => {
  const hip = 50 - q.crouch * 0.8;
  const at = (x: number, y: number) => about(x, y - q.crouch, hip, q.lean);
  const SHELL = "#ee6c38", DARK = "#c44a22", PALE = "#ffb184";
  const leg = (hx: number, foot: P, col: string) => {
    const h: P = at(hx, 62);
    ink.tube(col, [h, bend(h, foot, 34, 34, 1), [foot[0], foot[1] + 6]], 13);
    ink.fill(LINE, () => c.ellipse(foot[0] + 7, foot[1] + 7, 18, 8, 0, 0, TAU), 0);
  };
  const claw = (sh: P, hand: P, back: boolean) => {
    const el = bend(sh, hand, 48, 50, -1);
    ink.tube(back ? DARK : SHELL, [sh, el, hand], 15);
    c.save();
    c.translate(...hand);
    c.rotate(Math.atan2(hand[1] - el[1], hand[0] - el[0]));
    const gape = 0.05 + q.open * 0.5;
    // A small jaw that moves, under a big one that mostly doesn't.
    c.save();
    c.rotate(-gape);
    ink.fill(DARK, () => {
      c.moveTo(-6, -4);
      c.bezierCurveTo(0, -34, 36, -36, 58, -12);
      c.bezierCurveTo(61, -5, 54, -1, 48, -4);
      c.bezierCurveTo(36, -9, 24, -6, 12, 4);
      c.closePath();
    });
    c.restore();
    c.save();
    c.rotate(gape * 0.6);
    ink.fill(back ? DARK : SHELL, () => {
      c.moveTo(-10, 4);
      c.bezierCurveTo(-10, 48, 42, 56, 74, 20);
      c.bezierCurveTo(79, 11, 71, 5, 63, 9);
      c.bezierCurveTo(46, 18, 26, 12, 12, -2);
      c.closePath();
    });
    if (!back) ink.tone(PALE, () => c.ellipse(20, 31, 15, 5, 0.06, 0, TAU));
    c.restore();
    ink.fill(back ? DARK : SHELL, () => c.arc(-6, 0, 16, 0, TAU));
    c.restore();
  };
  // Pincers are long, so hold them further out than fists.
  const out = (h: P, dx: number, dy: number): P => {
    const k = clamp(1.3 - Math.abs(h[0] - 48) / 50);
    return [h[0] + dx * k, h[1] + dy * k];
  };
  claw(at(-20, 124), out(q.hb, 44, 46), true);
  leg(-24, q.fb, DARK);
  leg(22, q.ff, SHELL);
  const [bx, by] = at(0, 108);
  c.save();
  c.translate(bx, by);
  c.rotate(-q.lean * 0.9);
  // Eyes on stalks, trailing behind whatever the body is doing.
  const lag = -q.nod * 14 - b.vx * b.face * 0.012;
  for (const [x, h] of [[-14, 80], [26, 84]] as const) {
    ink.tube(SHELL, [[x, 34], [x + lag * 0.5, h - 12]], 9);
    const ex = x + lag, ey = h;
    ink.fill("#fffdf4", () => c.arc(ex, ey, 17, 0, TAU));
    if (look === "out" || look === "ouch") ink.line(LINE, 4.5, () => eyeX(c, ex + 2, ey, 6.5));
    else if (look === "dizzy") ink.line(LINE, 3.5, () => { for (let i = 0; i < 26; i++) c.lineTo(ex + Math.cos(i * 0.6 + t * 9) * i * 0.44, ey + Math.sin(i * 0.6 + t * 9) * i * 0.44); });
    else if (look === "glee") ink.line(LINE, 4.5, () => c.arc(ex, ey - 4, 8, 0.2, Math.PI - 0.2));
    else {
      ink.fill(LINE, () => c.arc(ex + 6, ey - (look === "sorry" ? -3 : 1), 7.5, 0, TAU), 0);
      ink.fill("#ffffff", () => c.arc(ex + 8.5, ey + 3, 2.4, 0, TAU), 0);
      const tilt = look === "sorry" ? -6 : look === "strain" ? 8 : 4;
      const inner = x < 0 ? 1 : -1;
      ink.line(LINE, 5, () => { c.moveTo(ex - 15, ey + 21 - (inner > 0 ? -tilt : tilt)); c.lineTo(ex + 15, ey + 21 - (inner > 0 ? tilt : -tilt)); });
    }
  }
  ink.fill(SHELL, () => c.ellipse(0, 0, 66, 48, 0, 0, TAU));
  ink.tone(DARK, () => { c.ellipse(0, 0, 63, 45, 0, Math.PI, TAU); c.ellipse(6, 8, 62, 30, 0, TAU, Math.PI, true); });
  ink.tone(PALE, () => c.ellipse(-24, 28, 17, 7, 0.45, 0, TAU));
  ink.tone(PALE, () => c.arc(0, 36, 4, 0, TAU));
  // Manners.
  const mx = 20, my = 2;
  if (look === "ouch" || look === "dizzy") ink.fill("#5b1a18", () => c.ellipse(mx, my - 2, 12, 14, 0, 0, TAU), 5);
  else if (look === "glee") ink.fill("#5b1a18", () => { c.moveTo(mx - 20, my + 6); c.quadraticCurveTo(mx, my - 30, mx + 22, my + 6); c.closePath(); }, 5);
  else if (look === "strain") ink.fill("#fffdf4", () => c.roundRect(mx - 17, my - 8, 34, 14, 6), 5);
  else if (look === "sorry" || look === "out") ink.line(LINE, 5, () => c.arc(mx, my - 12, 13, 0.5, Math.PI - 0.5));
  else ink.line(LINE, 5, () => c.arc(mx, my + 8, 14, Math.PI + 0.45, TAU - 0.45));
  if (b.hp < 40) bandage(c, ink, -34, 12, 0.6);
  // Bow tie.
  c.translate(10, -40);
  for (const s of [-1, 1]) ink.fill("#2d59c9", () => { c.moveTo(0, 0); c.lineTo(s * 24, 13); c.quadraticCurveTo(s * 28, 0, s * 24, -13); c.closePath(); }, 5);
  ink.fill("#1f3f96", () => c.arc(0, 0, 7, 0, TAU), 5);
  c.restore();
  claw(at(38, 112), out(q.hf, 34, -14), false);
};

/** All jaw. Has never once said "I don't know". */
const chad: Draw = (c, ink, q, look, t, b) => {
  const hip = 66 - q.crouch * 0.8;
  const at = (x: number, y: number) => about(x, y - q.crouch, hip, q.lean);
  const STEEL = "#d3dbe0", SHADE = "#98a7b1", TANK = "#1fae84", TANKD = "#12805f";
  const armed = b.state === "move" && b.move === "dash" && !(b.fake && b.phase !== "wind");
  const leg = (hx: number, foot: P, col: string) => {
    const h: P = at(hx, 68);
    ink.tube(col, [h, bend(h, [foot[0], foot[1] + 8], 34, 34, 1), [foot[0], foot[1] + 10]], 17);
    ink.fill("#f6f4ea", () => { c.moveTo(foot[0] - 15, foot[1]); c.lineTo(foot[0] - 14, foot[1] + 19); c.lineTo(foot[0] + 8, foot[1] + 19); c.quadraticCurveTo(foot[0] + 30, foot[1] + 14, foot[0] + 29, foot[1]); c.closePath(); }, 5);
  };
  const arm = (sh: P, hand: P, back: boolean) => {
    const el = bend(sh, hand, 50, 52, -1);
    ink.tube(back ? SHADE : STEEL, [sh, el], 27);
    ink.tube(back ? SHADE : STEEL, [el, hand], 20);
    c.save();
    c.translate(...hand);
    c.rotate(Math.atan2(hand[1] - el[1], hand[0] - el[0]));
    ink.fill(back ? "#c9a21a" : "#ffcf33", () => c.roundRect(-14, -20, 40, 40, 14));
    ink.line(LINE, 3.5, () => { for (const y of [-7, 5]) { c.moveTo(13, y); c.lineTo(24, y); } });
    c.restore();
  };
  arm(at(-46, 146), q.hb, true);
  leg(-15, q.fb, "#2b3f6b");
  leg(15, q.ff, "#3a558f");
  const [bx, by] = at(0, 66);
  c.save();
  c.translate(bx, by);
  c.rotate(-q.lean);
  // A triangle, standing on its point.
  ink.fill(TANK, () => { c.moveTo(-25, -8); c.lineTo(25, -8); c.quadraticCurveTo(36, 40, 62, 78); c.quadraticCurveTo(60, 100, 30, 100); c.lineTo(-30, 100); c.quadraticCurveTo(-60, 100, -62, 78); c.quadraticCurveTo(-36, 40, -25, -8); });
  ink.tone(TANKD, () => { c.moveTo(-23, -5); c.lineTo(-4, -5); c.quadraticCurveTo(-16, 40, -38, 78); c.lineTo(-58, 76); c.quadraticCurveTo(-34, 40, -23, -5); });
  ink.fill(STEEL, () => { c.moveTo(-22, 98); c.quadraticCurveTo(4, 58, 32, 98); c.closePath(); }, 5);
  ink.line(LINE, 4, () => { c.moveTo(4, 62); c.lineTo(4, 40); c.moveTo(-16, 50); c.quadraticCurveTo(4, 40, 28, 52); });
  ink.line("#ffcf33", 6, () => { c.moveTo(-20, 97); c.quadraticCurveTo(6, 46, 32, 97); });
  ink.fill("#ffcf33", () => c.arc(5, 66, 9, 0, TAU), 4);
  // The head turns a little behind the body.
  c.translate(6, 104);
  c.rotate(-q.nod * 0.7 + q.lean * 0.45);
  const j = look === "ouch" ? 7 : 0;
  ink.fill(STEEL, () => { c.moveTo(-28, 62); c.lineTo(-29, 26); c.lineTo(-24, 2 - j); c.lineTo(4, -13 - j); c.lineTo(36, -9 - j); c.lineTo(45, 10 - j); c.lineTo(35, 32); c.lineTo(35, 62); c.closePath(); });
  ink.tone(SHADE, () => { c.moveTo(-26, 60); c.lineTo(-26, 26); c.lineTo(-21, 4 - j); c.lineTo(4, -10 - j); c.lineTo(-6, 14); c.lineTo(-10, 60); c.closePath(); });
  // Awarded it to himself.
  ink.fill("#ffcf33", () => { c.moveTo(-31, 54); c.lineTo(-33, 86); c.lineTo(-20, 80); c.lineTo(-10, 90); c.lineTo(2, 82); c.lineTo(14, 92); c.lineTo(24, 83); c.lineTo(42, 90); c.lineTo(38, 58); c.lineTo(20, 62); c.lineTo(-18, 58); c.lineTo(-20, 40); c.closePath(); });
  if (look === "out" || look === "ouch" || look === "dizzy") {
    // The glasses have left the building.
    for (const x of [6, 27]) {
      ink.fill("#fffdf4", () => c.arc(x, 42, 9.5, 0, TAU), 4);
      if (look === "dizzy") ink.fill(LINE, () => c.arc(x + Math.cos(t * 9) * 4, 42 + Math.sin(t * 9) * 4, 3.5, 0, TAU), 0);
      else ink.line(LINE, 4, () => eyeX(c, x, 42, 5));
    }
    const gx = look === "ouch" ? 22 : 12, gy = look === "ouch" ? 74 : 66;
    ink.fill(LINE, () => { c.moveTo(gx - 28, gy + 4); c.lineTo(gx + 26, gy + 10); c.lineTo(gx + 22, gy - 4); c.lineTo(gx + 4, gy - 6); c.lineTo(gx - 4, gy); c.lineTo(gx - 24, gy - 10); c.closePath(); }, 2);
  } else {
    ink.fill(LINE, () => { c.moveTo(-22, 50); c.lineTo(42, 50); c.lineTo(39, 34); c.quadraticCurveTo(30, 28, 22, 36); c.lineTo(17, 42); c.quadraticCurveTo(8, 27, -3, 36); c.lineTo(-7, 43); c.lineTo(-22, 45); c.closePath(); }, 3);
    ink.tone("#7fe8c9", () => { c.moveTo(0, 46); c.lineTo(7, 46); c.lineTo(3, 38); c.closePath(); c.moveTo(24, 46); c.lineTo(31, 46); c.lineTo(27, 38); c.closePath(); });
    if (look === "sorry") ink.fill("#8fd3ff", () => c.ellipse(-20, 28, 5, 8, 0, 0, TAU), 3.5);
  }
  if (look === "ouch") ink.fill("#5b1a18", () => c.ellipse(22, 8, 13, 13, 0, 0, TAU), 5);
  else if (look === "glee" || look === "strain") ink.fill("#fffdf4", () => { c.moveTo(6, 16); c.lineTo(38, 18); c.quadraticCurveTo(32, 0, 14, 4); c.closePath(); }, 4.5);
  else if (look === "sorry" || look === "out" || look === "dizzy") ink.line(LINE, 4.5, () => { c.moveTo(8, 8); for (let i = 1; i < 6; i++) c.lineTo(8 + i * 5.5, 8 + (i % 2) * 5); });
  else ink.line(LINE, 5, () => { c.moveTo(9, 9); c.quadraticCurveTo(26, 4, 37, 17); });
  ink.line(LINE, 3.5, () => { c.moveTo(16, -9 - j); c.lineTo(17, -3 - j); });
  if (b.hp < 40) bandage(c, ink, -14, 22, -0.5);
  c.restore();
  if (armed) {
    c.save();
    c.translate((q.hf[0] + q.hb[0]) / 2, (q.hf[1] + q.hb[1]) / 2);
    c.rotate(q.wa);
    // It is a very long em dash.
    ink.fill("#fffdf4", () => c.roundRect(-20, -13, 218, 26, 5), 7);
    ink.tone("#c7d2e8", () => c.rect(-16, -10, 210, 7));
    c.restore();
  }
  arm(at(48, 146), q.hf, false);
};

/** `tall` is where speech starts, above the feet. */
export const CAST: Record<FighterId, { draw: Draw; tall: number }> = {
  gemini: { draw: gemini, tall: 242 },
  chad: { draw: chad, tall: 262 },
  clawed: { draw: clawed, tall: 226 },
  grokk: { draw: grokk, tall: 262 },
  deep: { draw: deep, tall: 226 },
  llama: { draw: llama, tall: 252 },
  mistral: { draw: mistral, tall: 222 },
  clip: { draw: clip, tall: 250 },
};
