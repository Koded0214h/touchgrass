import { type Ctx, TAU, lerp } from "@/scenes/util";
import { CAST } from "./cast";
import { Ink, type Look, type P, type Pose } from "./ink";
import { type Body, MOVES } from "./sim";

const GUARD: Pose = { lean: 0.04, crouch: 4, nod: 0, hf: [60, 116], hb: [34, 100], ff: [26, 0], fb: [-26, 0], open: 0.35, wa: 1.9 };
const p = (o: Partial<Pose>): Pose => ({ ...GUARD, ...o });

const WIND: Record<string, Pose> = {
  jab: p({ lean: -0.08, hf: [30, 112] }),
  cross: p({ lean: -0.22, hb: [-34, 112], hf: [54, 124] }),
  kick: p({ lean: -0.12, crouch: 12, ff: [14, 44], hf: [34, 126] }),
  uppercut: p({ lean: 0.24, crouch: 34, hf: [22, 34], hb: [44, 112] }),
  flykick: p({ lean: 0.2, crouch: 32, hf: [-20, 60], hb: [-34, 70] }),
  headbutt: p({ lean: -0.42, crouch: 12, hf: [-10, 84], hb: [-40, 84] }),
  refactor: p({ lean: -0.2, crouch: 14, hf: [40, 176], hb: [-24, 176], open: 1 }),
  right: p({ lean: 0.12, hf: [46, 112], hb: [42, 108], nod: 0.2, open: 0.1 }),
  dash: p({ lean: -0.3, hf: [-24, 176], hb: [-40, 160], wa: 2.5 }),
  cite: p({ lean: -0.3, hf: [-44, 150], hb: [44, 116] }),
  glue: p({ lean: -0.34, hf: [-50, 158], hb: [46, 120] }),
  twin: p({ lean: -0.26, crouch: 16, hf: [-20, 100], hb: [-44, 96] }),
  rebrand: p({ lean: 0, hf: [62, 190], hb: [-62, 190], open: 1 }),
  roast: p({ lean: -0.42, crouch: 8, nod: -0.45, hf: [20, 84], hb: [-44, 92] }),
  think: p({ lean: -0.04, crouch: 6, nod: 0.22, hf: [46, 142], hb: [40, 92] }),
  fork: p({ lean: -0.14, crouch: 14, hf: [84, 160], hb: [-80, 160], open: 1 }),
  spit: p({ lean: -0.34, nod: -0.5, hf: [36, 96], hb: [-30, 96] }),
  gust: p({ lean: -0.3, crouch: 10, hf: [-52, 110], hb: [-66, 140] }),
  tab: p({ lean: -0.12, crouch: 10, hf: [10, 118], hb: [-16, 112] }),
};
const ACT: Record<string, Pose> = {
  jab: p({ lean: 0.2, hf: [126, 124], hb: [30, 112] }),
  cross: p({ lean: 0.38, hb: [134, 126], hf: [30, 104], fb: [-40, 6] }),
  kick: p({ lean: -0.4, ff: [140, 104], hf: [10, 128], hb: [-46, 92] }),
  uppercut: p({ lean: -0.16, crouch: -16, hf: [66, 218], hb: [-10, 84], ff: [16, 12] }),
  flykick: p({ lean: -0.62, ff: [112, 66], fb: [34, 78], hf: [-20, 134], hb: [-60, 112] }),
  headbutt: p({ lean: 1.05, crouch: 10, hf: [-34, 90], hb: [-60, 74], ff: [40, 0], fb: [-56, 8] }),
  refactor: p({ lean: 0.4, hf: [122, 134], hb: [116, 92], open: 1 }),
  right: p({ lean: 0.2, hf: [96, 132], hb: [40, 104], nod: 0.35, open: 0.1 }),
  dash: p({ lean: 0.46, hf: [104, 96], hb: [84, 82], wa: -0.12, ff: [48, 0], fb: [-44, 4] }),
  cite: p({ lean: 0.3, hf: [124, 128], hb: [-20, 96] }),
  glue: p({ lean: 0.36, hf: [120, 116], hb: [-24, 96] }),
  twin: p({ lean: 0.24, hf: [128, 128], hb: [-30, 90] }),
  rebrand: p({ lean: 0, crouch: -8, hf: [70, 206], hb: [-70, 206], open: 1 }),
  roast: p({ lean: 0.4, nod: 0.15, hf: [-10, 80], hb: [-56, 84], fb: [-44, 0] }),
  think: p({ lean: 0.7, crouch: 26, hf: [104, 26], hb: [84, 20], ff: [40, 0], fb: [-40, 0] }),
  fork: p({ lean: 0.22, hf: [118, 120], hb: [96, 92], open: 1 }),
  spit: p({ lean: 0.4, nod: 0.3, hf: [30, 84], hb: [-40, 84] }),
  gust: p({ lean: 0.34, hf: [122, 150], hb: [112, 104] }),
  tab: p({ lean: 0.3 }),
};

export class Puppet {
  pose: Pose = { ...GUARD, hf: [...GUARD.hf], hb: [...GUARD.hb], ff: [...GUARD.ff], fb: [...GUARD.fb] };
  /** Height the body turns about when tumbling, and lies at when flat. */
  mid = 92;
  rot = 0;
  flash = 0;
  squash = 0;
  private stride = 0;

  update(b: Body, t: number, dt: number) {
    let q: Pose = GUARD;
    let rate = 16;
    const bob = Math.sin(t * 7 + b.side * 2) * 3.5;
    if (b.state === "idle" || b.state === "walk") {
      q = p({ crouch: 5 + bob, hf: [60, 116 + bob], hb: [34, 100 - bob] });
      if (b.state === "walk") {
        this.stride += b.vx * b.face * dt * 0.036;
        const a = this.stride;
        q.ff = [Math.sin(a) * 30 + 4, Math.max(0, Math.cos(a)) * 20];
        q.fb = [-Math.sin(a) * 30 - 4, Math.max(0, -Math.cos(a)) * 20];
        q.lean = 0.1 * Math.sign(b.vx * b.face);
      }
    } else if (b.state === "move") {
      q = b.phase === "wind" ? WIND[b.move] : b.phase === "act" ? ACT[b.move] : GUARD;
      rate = b.phase === "wind" ? Math.max(7, 2.6 / MOVES[b.move].wind) : b.phase === "act" ? 42 : 11;
      if (b.phase === "wind" && b.sorry && b.s < 0.4) q = p({ lean: 0.22, hf: [48, 118], hb: [44, 112], nod: 0.35, open: 0.1 });
      if (b.move === "tab" && b.phase === "act") {
        // One hand, then the other, very fast.
        const left = Math.floor(b.s / 0.1) % 2 > 0;
        q = { ...q, hf: left ? [130, 124] : [30, 110], hb: left ? [20, 104] : [136, 118] };
      }
      if (b.move === "think" && b.phase === "wind") q = { ...q, nod: 0.1 + Math.sin(t * 2.2) * 0.16 };
      if (b.move === "right" && b.phase !== "rest") q = { ...q, nod: 0.18 + Math.sin(t * 16) * 0.2 };
      if (b.move === "dash" && b.phase === "rest") q = b.fake ? p({ lean: 0.1, hf: [66, 110], hb: [56, 104], nod: 0.4 }) : { ...ACT.dash, lean: 0.3 };
    } else if (b.state === "grab") q = p({ lean: -0.08, crouch: 6, hf: [26, 206], hb: [-22, 206], open: 0.5 });
    else if (b.state === "block") {
      q = p({ lean: -0.16, crouch: 16, hf: [50, 142], hb: [46, 108], open: 0 });
      rate = 30;
    } else if (b.state === "hurt") {
      q = p({ lean: -0.5, crouch: 8, nod: -0.5, hf: [44, 70], hb: [-44, 84], ff: [34, 6] });
      rate = 38;
    } else if (b.state === "air" || b.state === "held") {
      const w = Math.sin(t * 26);
      q = p({ lean: -0.2, nod: -0.3, hf: [52, 150 + w * 28], hb: [-48, 150 - w * 28], ff: [36, 22 + w * 18], fb: [-36, 22 - w * 18], open: 1 });
      rate = 26;
    } else if (b.state === "down" || b.state === "ko") q = p({ lean: 0, nod: 0.1, hf: [66, 160], hb: [-60, 150], ff: [28, 6], fb: [-28, 0], open: 0.8 });
    else if (b.state === "stunned") q = p({ lean: 0.12 + Math.sin(t * 5) * 0.14, crouch: 16, nod: Math.sin(t * 5 + 1) * 0.3, hf: [36, 52], hb: [-28, 52] });
    else if (b.state === "win") {
      const j = Math.max(0, Math.sin(t * 7)) * 16;
      q = b.who.id === "chad" || b.who.id === "grokk" ? p({ lean: -0.06, crouch: Math.sin(t * 6) * 6, hf: [72, 186], hb: [-72, 186], ff: [34, 0], fb: [-34, 0] }) : p({ lean: 0, crouch: -j, hf: [70, 200 + j], hb: [-70, 200 + j], open: 0.5 + Math.sin(t * 14) * 0.5, ff: [24, j], fb: [-24, j] });
    }
    const k = 1 - Math.exp(-rate * dt);
    const o = this.pose;
    for (const key of ["lean", "crouch", "nod", "open", "wa"] as const) o[key] = lerp(o[key], q[key], k);
    for (const key of ["hf", "hb", "ff", "fb"] as const) for (const i of [0, 1] as const) o[key][i] = lerp(o[key][i], q[key][i], k);
    const flat = b.state === "down" || b.state === "ko";
    this.mid = lerp(this.mid, flat ? 46 : 92, 1 - Math.exp(-18 * dt));
    const loose = b.state === "air" || b.state === "held" || flat;
    this.rot = loose ? (flat ? lerp(this.rot, nearest(this.rot, b.rot), 1 - Math.exp(-20 * dt)) : b.rot) : lerp(this.rot, nearest(this.rot, 0), 1 - Math.exp(-14 * dt));
    this.flash = Math.max(0, this.flash - dt);
    this.squash *= Math.exp(-11 * dt);
  }

  /** Where the head is, in units relative to the fighter's feet, for speech and stars. */
  head(b: Body): P {
    const up = b.state === "down" || b.state === "ko" ? 100 : b.state === "air" || b.state === "held" ? 190 : CAST[b.who.id].tall - this.pose.crouch;
    return [Math.sin(this.pose.lean) * 90 * b.face, up];
  }

  draw(c: Ctx, b: Body, t: number) {
    c.save();
    c.translate(0, -this.mid);
    c.rotate(this.rot);
    c.scale(b.face * (1 + this.squash * 0.3), 1 - this.squash * 0.28);
    // From here y points up, and the origin is back between the feet.
    c.scale(1, -1);
    c.translate(0, -92);
    const look = face(b);
    const ink = new Ink(c, this.flash > 0);
    CAST[b.who.id].draw(c, ink, this.pose, look, t, b);
    c.restore();
  }
}
const nearest = (from: number, to: number) => to + Math.round((from - to) / TAU) * TAU;

function face(b: Body): Look {
  if (b.state === "ko" || (b.hp <= 0 && b.state === "down")) return "out";
  if (b.state === "stunned" || b.state === "down") return "dizzy";
  if (b.state === "hurt" || b.state === "air" || b.state === "held") return "ouch";
  if (b.state === "win") return "glee";
  if (b.state === "move" && (b.sorry && b.phase === "wind" || b.move === "right" || (b.move === "think" && b.phase === "wind") || (b.fake && b.phase === "rest"))) return "sorry";
  if (b.state === "move" || b.state === "grab") return "strain";
  return "set";
}
