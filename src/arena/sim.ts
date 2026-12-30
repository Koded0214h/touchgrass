import { type Rng, between, clamp, pick, rng } from "../scenes/util.ts";
import { FIGHTERS, type Fighter, type FighterId, type LineKind, type SpecialId } from "./fighters.ts";

/**
 * The whole fight, with no drawing in it. Seeded, so the same seed and the same
 * thrown sheep always give the same result. A fighter is about 190 units tall.
 */

type BasicId = "jab" | "cross" | "kick" | "uppercut" | "flykick" | "headbutt";
export type MoveId = BasicId | SpecialId;
export interface Move {
  wind: number;
  act: number;
  rest: number;
  reach: number;
  dmg: number;
  kx: number;
  /** Upward push. Anything here sends them flying. */
  ky?: number;
  /** Speed the attacker throws themselves forward and up with. */
  run?: number;
  hop?: number;
  heavy?: boolean;
  /** Lands this many times, and only the last sends them flying. */
  hits?: number;
  /** Seconds the other side is left standing there. */
  stun?: number;
  /** Launches things instead of hitting directly. */
  shot?: { kind: ShotKind; n: number; gap: number; vx: number; vy?: number; y: number; flop?: number };
  /** Makes somebody feel better. */
  heals?: "foe" | "self";
}
export type ShotKind = "cite" | "pizza" | "twin" | "cria" | "spit" | "gust";
export const MOVES: Record<MoveId, Move> = {
  jab: { wind: 0.12, act: 0.08, rest: 0.13, reach: 146, dmg: 3, kx: 150 },
  cross: { wind: 0.17, act: 0.09, rest: 0.22, reach: 154, dmg: 5, kx: 280 },
  kick: { wind: 0.24, act: 0.1, rest: 0.28, reach: 164, dmg: 7, kx: 520 },
  uppercut: { wind: 0.3, act: 0.12, rest: 0.42, reach: 136, dmg: 9, kx: 230, ky: 820, heavy: true },
  flykick: { wind: 0.2, act: 0.6, rest: 0.3, reach: 130, dmg: 9, kx: 560, ky: 380, run: 640, hop: 470, heavy: true },
  headbutt: { wind: 0.36, act: 0.34, rest: 0.42, reach: 114, dmg: 8, kx: 640, ky: 300, run: 860, heavy: true },
  refactor: { wind: 0.42, act: 0.42, rest: 0.4, reach: 130, dmg: 17, kx: 980, ky: 620, run: 760, heavy: true },
  right: { wind: 0.5, act: 0.1, rest: 0.8, reach: 0, dmg: 0, kx: 0, heals: "foe" },
  dash: { wind: 0.62, act: 0.16, rest: 0.6, reach: 280, dmg: 18, kx: 820, ky: 640, heavy: true },
  cite: { wind: 0.34, act: 0.5, rest: 0.35, reach: 0, dmg: 5, kx: 260, shot: { kind: "cite", n: 3, gap: 0.15, vx: 760, y: 110, flop: 0.2 } },
  glue: { wind: 0.42, act: 0.2, rest: 0.35, reach: 0, dmg: 7, kx: 0, stun: 1.5, shot: { kind: "pizza", n: 1, gap: 1, vx: 620, vy: 330, y: 150 } },
  twin: { wind: 0.36, act: 0.3, rest: 0.5, reach: 0, dmg: 14, kx: 640, ky: 520, heavy: true, shot: { kind: "twin", n: 1, gap: 1, vx: 820, y: 96 } },
  rebrand: { wind: 0.5, act: 0.1, rest: 0.7, reach: 0, dmg: 0, kx: 0, heals: "self" },
  roast: { wind: 0.5, act: 0.36, rest: 0.5, reach: 262, dmg: 17, kx: 700, ky: 460, heavy: true },
  think: { wind: 2.3, act: 0.3, rest: 0.8, reach: 380, dmg: 30, kx: 700, ky: 980, heavy: true },
  fork: { wind: 0.4, act: 0.6, rest: 0.3, reach: 0, dmg: 9, kx: 380, ky: 430, heavy: true, shot: { kind: "cria", n: 3, gap: 0.24, vx: 520, y: 0, flop: 0.33 } },
  spit: { wind: 0.26, act: 0.4, rest: 0.3, reach: 0, dmg: 6, kx: 300, shot: { kind: "spit", n: 3, gap: 0.13, vx: 700, vy: 120, y: 170 } },
  gust: { wind: 0.34, act: 0.3, rest: 0.35, reach: 0, dmg: 14, kx: 180, ky: 1080, heavy: true, shot: { kind: "gust", n: 1, gap: 1, vx: 520, y: 80 } },
  tab: { wind: 0.3, act: 0.62, rest: 0.4, reach: 172, dmg: 5, kx: 640, ky: 560, run: 420, hits: 4 },
};
const BASIC = new Set<MoveId>(["jab", "cross", "kick", "uppercut", "flykick", "headbutt"]);
const special = (m: MoveId) => !BASIC.has(m);
const BURN = 0.2;

export type State = "idle" | "walk" | "move" | "hurt" | "air" | "down" | "rise" | "block" | "stunned" | "grab" | "held" | "win" | "ko";
export interface Body {
  who: Fighter;
  side: 0 | 1;
  x: number;
  /** Height of the feet above the ground. */
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  face: 1 | -1;
  hp: number;
  /** Fills as they give and take a beating; full means a special. */
  meter: number;
  state: State;
  /** Seconds in this state. */
  s: number;
  move: MoveId;
  phase: "wind" | "act" | "rest";
  landed: boolean;
  /** ChadGPT's weapon turned out not to exist. */
  fake: boolean;
  /** Clawed is apologising before the hit. */
  sorry: boolean;
  think: number;
  want: number;
  chain: number;
  safe: number;
  bounces: number;
  mute: number;
  wary: boolean;
  /** Things launched, or hits landed, by this move so far. */
  shots: number;
  again: number;
}
export type ItemId = "sheep" | "token" | "sign";
export interface Thing {
  kind: ItemId | ShotKind | "runner";
  /** The move that launched it. */
  move: MoveId | null;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  age: number;
  from: number;
  fake: boolean;
  hit: [boolean, boolean];
  dead: boolean;
}
export type Cause = MoveId | "sheep" | "sign" | "stampede" | "wall";
export type Ev =
  | { type: "hit"; x: number; y: number; dmg: number; heavy: boolean; side: 0 | 1; cause: Cause }
  | { type: "block" | "refuse"; x: number; y: number; side: 0 | 1 }
  | { type: "say"; side: 0 | 1; text: string }
  | { type: "swing"; side: 0 | 1; move: MoveId }
  | { type: "grab" | "stun"; side: 0 | 1; x: number; y: number; by?: MoveId }
  | { type: "poof"; side: 0 | 1; x: number; y: number; text: string }
  | { type: "heal"; side: 0 | 1; amount: number; by: 0 | 1 }
  | { type: "land"; x: number; hard: number }
  | { type: "pickup"; side: 0 | 1; x: number; y: number }
  | { type: "drop"; kind: ItemId; x: number }
  | { type: "stampede" }
  | { type: "sudden" }
  | { type: "ko"; side: 0 | 1; cause: Cause };

const GRAVITY = 2100;
const HP = 100;
/** How close two fighters can stand. */
const APART = 112;
export const FULL_CHARGE = 3;
const RECHARGE = 5;

export class Sim {
  f: [Body, Body];
  things: Thing[] = [];
  events: Ev[] = [];
  t = 0;
  /** The world holds its breath for a moment on a good hit. */
  stop = 0;
  on = false;
  half: number;
  charge = 2;
  loser: Body | null = null;
  cause: Cause | null = null;
  /** When the sheep come through. */
  herd: number;
  sudden = false;
  private r: Rng;

  constructor(a: FighterId, b: FighterId, seed: number, half = 500) {
    this.r = rng(seed);
    this.half = half;
    this.herd = between(this.r, 11, 19);
    this.f = [this.body(FIGHTERS[a], 0), this.body(FIGHTERS[b], 1)];
  }

  private body(who: Fighter, side: 0 | 1): Body {
    return {
      who, side, x: (side ? 1 : -1) * Math.min(210, this.half * 0.55), y: 0, vx: 0, vy: 0, rot: 0, spin: 0, face: side ? -1 : 1,
      hp: HP, meter: 25, state: "idle", s: 0, move: "jab", phase: "wind", landed: false, fake: false, sorry: false,
      think: between(this.r, 0.1, 0.5), want: 130, chain: 0, safe: 0, bounces: 0, mute: 0, wary: false, shots: 0, again: 0,
    };
  }
  foe = (b: Body) => this.f[b.side ? 0 : 1];

  /** The player throws something in. Returns false if they have nothing left to throw. */
  toss(kind: ItemId, x: number) {
    if (!this.on || this.loser || this.charge < 1) return false;
    this.charge--;
    const at = clamp(x, -this.half, this.half);
    this.things.push({ kind, move: null, x: at, y: 720, vx: 0, vy: kind === "token" ? -120 : -500, rot: 0, spin: kind === "sheep" ? 5 : 0, age: 0, from: -1, fake: false, hit: [false, false], dead: false });
    this.events.push({ type: "drop", kind, x: at });
    return true;
  }

  step(dt: number) {
    if (this.stop > 0) {
      this.stop -= dt;
      return;
    }
    this.t += dt;
    if (this.on && !this.loser) {
      this.charge = Math.min(FULL_CHARGE, this.charge + dt / RECHARGE);
      if (this.t > this.herd && this.herd > 0) this.stampede();
      if (this.t > 48 && !this.sudden) {
        this.sudden = true;
        this.events.push({ type: "sudden" });
      }
    }
    for (const b of this.f) this.tick(b, dt);
    const [a, b] = this.f;
    const gap = b.x - a.x;
    if (Math.abs(gap) < APART && a.y < 60 && b.y < 60 && ![a.state, b.state].some((s) => s === "down" || s === "ko" || s === "held" || s === "air")) {
      const push = ((APART - Math.abs(gap)) / 2) * Math.sign(gap || 1) * Math.min(1, dt * 14);
      a.x -= push;
      b.x += push;
    }
    for (const q of this.things) this.fly(q, dt);
    this.things = this.things.filter((q) => !q.dead);
  }

  private stampede() {
    this.herd = -1;
    this.events.push({ type: "stampede" });
    const d = this.r() < 0.5 ? 1 : -1;
    for (let i = 0; i < 7; i++)
      this.things.push({ kind: "runner", move: null, x: -d * (this.half + 700 + i * between(this.r, 90, 130)), y: 0, vx: d * between(this.r, 660, 760), vy: 0, rot: 0, spin: 0, age: this.r() * 5, from: -1, fake: false, hit: [false, false], dead: false });
  }

  private say(b: Body, kind: LineKind, chance = 1) {
    if (b.mute > 0 || this.r() > chance) return;
    this.speak(b, pick(this.r, b.who.lines[kind]));
  }
  private speak(b: Body, text: string) {
    b.mute = 3.4;
    this.events.push({ type: "say", side: b.side, text });
  }
  greet(side: 0 | 1) {
    this.speak(this.f[side], pick(this.r, this.f[side].who.lines.intro));
  }

  private go(b: Body, state: State) {
    b.state = state;
    b.s = 0;
  }
  private attack(b: Body, move: MoveId) {
    this.go(b, "move");
    b.move = move;
    b.phase = "wind";
    b.landed = false;
    b.shots = 0;
    b.face = this.foe(b).x >= b.x ? 1 : -1;
    b.fake = move === "dash" && this.r() < 0.3;
    b.sorry = false;
    this.foe(b).wary = this.r() < this.foe(b).who.guard;
    if (special(move)) b.meter = 0;
    b.again = 0;
    const own = b.who.specials.find((q) => q.id === move);
    if (own) this.speak(b, pick(this.r, own.say));
    else if (b.who.id === "clawed" && MOVES[move].heavy && b.mute <= 0 && this.r() < 0.4) {
      b.sorry = true;
      this.speak(b, "Sorry about this!");
    }
  }

  private tick(b: Body, dt: number) {
    const foe = this.foe(b);
    b.s += dt;
    b.safe -= dt;
    b.mute -= dt;
    if (b.state !== "held") this.travel(b, dt);
    switch (b.state) {
      case "idle":
      case "walk":
        b.face = foe.x >= b.x ? 1 : -1;
        if (this.loser) {
          if (this.loser !== b && b.s > 0.5) {
            this.go(b, "win");
            b.mute = 0;
            this.say(b, "win");
          }
        } else if (this.on) this.decide(b, foe, dt);
        break;
      case "move":
        this.act(b, foe);
        break;
      case "hurt":
        if (b.s > 0.3) this.go(b, "idle");
        break;
      case "block":
        if (b.s > 0.42) this.go(b, "idle");
        break;
      case "stunned":
        if (b.s > 1.9) this.go(b, "idle");
        break;
      case "down":
        if (b.hp <= 0) this.go(b, "ko");
        else if (b.s > 0.5) this.go(b, "rise");
        break;
      case "rise":
        b.rot = 0;
        if (b.s > 0.34) {
          b.safe = 0.35;
          this.go(b, "idle");
          b.think = between(this.r, 0, 0.2);
        }
        break;
      case "grab":
        foe.x = b.x + b.face * 6;
        foe.y = 168 + Math.sin(b.s * 20) * 6;
        foe.rot = b.face * b.s * 13;
        if (b.s > 0.95) {
          this.go(foe, "air");
          this.strike(b, foe, "refactor", b.x, 200);
          this.go(b, "idle");
          b.think = 0.5;
        }
        break;
      default:
    }
  }

  /** Falling, sliding, and bouncing off the edges. */
  private travel(b: Body, dt: number) {
    b.x += b.vx * dt;
    if (b.y > 0 || b.vy > 0) {
      b.vy -= GRAVITY * dt;
      b.y += b.vy * dt;
      if (b.state === "air") b.rot += b.spin * dt;
      if (b.y <= 0) {
        b.y = 0;
        const hard = -b.vy;
        b.vy = 0;
        if (b.state === "air") {
          this.events.push({ type: "land", x: b.x, hard });
          if (hard > 520 && b.bounces++ < 2) {
            b.vy = hard * 0.42;
            b.vx *= 0.7;
            b.spin *= 0.6;
          } else {
            b.rot = -b.face * (Math.PI / 2);
            this.go(b, "down");
          }
        }
      }
    } else if (b.state !== "walk" && !(b.state === "move" && b.phase === "act")) b.vx *= Math.exp(-8 * dt);
    const edge = this.half - 84;
    if (Math.abs(b.x) > edge) {
      b.x = clamp(b.x, -edge, edge);
      if (b.state === "air" && Math.abs(b.vx) > 340) {
        b.vx *= -0.55;
        b.spin *= -1;
        this.wound(b, 2, "wall");
        this.events.push({ type: "hit", x: b.x, y: b.y + 80, dmg: 2, heavy: true, side: b.side, cause: "wall" });
      } else b.vx = 0;
    }
  }

  private decide(b: Body, foe: Body, dt: number) {
    const d = Math.abs(foe.x - b.x);
    const r = this.r;
    // Something is coming, and they noticed.
    if (b.wary && foe.state === "move" && foe.phase !== "rest" && MOVES[foe.move].reach > 0 && d < MOVES[foe.move].reach + 60 && foe.s > MOVES[foe.move].wind * 0.5) {
      b.wary = false;
      b.vx = 0;
      return this.go(b, "block");
    }
    b.think -= dt;
    const helpless = foe.state === "down" || foe.state === "rise" || foe.state === "held";
    // A free token is worth a detour.
    const snack = this.things.find((q) => q.kind === "token" && q.y < 60);
    const target = snack && Math.abs(snack.x - b.x) < 460 ? snack.x : helpless ? foe.x - b.face * 210 : foe.x - b.face * b.want;
    const off = target - b.x;
    if (Math.abs(off) > 14) {
      if (b.state !== "walk") this.go(b, "walk");
      b.vx = Math.sign(off) * b.who.speed * (snack ? 1.5 : 1) * (Math.sign(off) === b.face ? 1 : 0.75);
    } else if (b.state === "walk") {
      b.vx = 0;
      this.go(b, "idle");
    }
    if (b.think > 0) return;
    b.think = b.who.pace * between(r, 0.5, 1.6);
    b.want = r() < 0.72 ? between(r, 112, 142) : between(r, 200, 330);
    if (helpless) return this.say(b, "taunt", 0.3);
    if (foe.safe > 0) return;
    if (b.meter >= 100 && d < 420) {
      const total = b.who.specials.reduce((s, q) => s + q.weight, 0);
      let n = r() * total;
      const id = b.who.specials.find((q) => (n -= q.weight) < 0)!.id;
      if (!MOVES[id].reach || d < MOVES[id].reach + (MOVES[id].run ? 220 : -10)) return this.attack(b, id);
      b.want = 115;
      return;
    }
    if (foe.y > 60) {
      if (d < 148 && r() < 0.6) this.attack(b, r() < 0.5 ? "uppercut" : "kick");
      return;
    }
    if (d > 190 && d < 400 && r() < 0.36) return this.attack(b, r() < 0.55 ? "flykick" : "headbutt");
    if (d > 160) return;
    const n = r();
    b.chain = 0;
    this.attack(b, n < 0.44 ? "jab" : n < 0.66 ? "cross" : n < 0.86 ? "kick" : "uppercut");
  }

  private act(b: Body, foe: Body) {
    const m = MOVES[b.move];
    const wind = m.wind + (b.sorry ? 0.4 : 0);
    if (b.phase === "wind" && b.s >= wind) {
      b.phase = "act";
      b.s = 0;
      if (m.run) b.vx = b.face * m.run;
      if (m.hop) {
        b.vy = m.hop;
        b.y = Math.max(b.y, 1);
      }
      this.events.push({ type: "swing", side: b.side, move: b.move });
      if (b.move === "dash" && b.fake) {
        this.events.push({ type: "poof", side: b.side, x: b.x + b.face * 120, y: 150, text: "doesn’t exist" });
        b.mute = 0;
        this.speak(b, "I may have made that sword up.");
      }
      if (m.heals) {
        const who = m.heals === "self" ? b : foe;
        const amount = Math.min(HP - who.hp, 8);
        who.hp += amount;
        this.events.push({ type: "heal", side: who.side, amount, by: b.side });
        // Being agreed with is disarming.
        if (who === foe && foe.y <= 0 && !["down", "rise"].includes(foe.state)) {
          foe.vx = 0;
          this.go(foe, "stunned");
          foe.s = 1;
        }
      }
      if (b.move === "roast" && this.r() < BURN) {
        // Got a little of it on itself.
        b.fake = true;
        this.events.push({ type: "poof", side: b.side, x: b.x, y: 210, text: "self-own" });
        this.hurt(b, 9, -b.face * 200, 300, true, "roast", b.x + b.face * 20, 150);
        return;
      }
    }
    if (b.phase === "wind" && b.move === "think" && b.s > 1.15 && !b.shots) {
      b.shots = 1;
      this.speak(b, pick(this.r, ["Wait. Actually…", "Hold on, let me double-check."]));
    }
    if (b.phase === "act") {
      if (m.shot) {
        const q = m.shot;
        const due = Math.min(q.n, Math.floor(b.s / q.gap) + 1);
        while (b.shots < due) {
          b.shots++;
          this.things.push({ kind: q.kind, move: b.move, x: b.x + b.face * 60, y: q.y + (q.kind === "cite" ? b.shots * 14 : 0), vx: b.face * q.vx * between(this.r, 0.92, 1.08), vy: q.vy ?? 0, rot: 0, spin: q.kind === "pizza" ? 9 : 0, age: q.kind === "cite" ? b.shots : 0, from: b.side, fake: this.r() < (q.flop ?? 0), hit: [false, false], dead: false });
        }
      } else if (m.reach && !b.landed && !b.fake && b.s >= b.again) {
        const d = (foe.x - b.x) * b.face;
        if (d > -30 && d < m.reach && Math.abs(foe.y - b.y) < 150 && foe.safe <= 0 && !["down", "rise", "ko", "held"].includes(foe.state)) {
          b.landed = true;
          if (b.move === "refactor" && foe.state !== "block") {
            this.events.push({ type: "grab", side: b.side, x: foe.x, y: 110 });
            this.go(b, "grab");
            b.vx = 0;
            this.go(foe, "held");
            foe.vx = foe.vy = 0;
            return;
          }
          this.strike(b, foe, b.move, b.x + b.face * Math.min(d, m.reach * 0.8), 118 + foe.y * 0.7);
          if (b.state !== "move") return;
          if (m.hits && ++b.shots < m.hits) {
            b.landed = false;
            b.again = b.s + 0.1;
          } else if (m.run) b.vx *= 0.25;
        }
      }
      const flying = m.hop && b.y > 0;
      if (b.s >= m.act && !flying) {
        b.phase = "rest";
        b.s = 0;
      }
    }
    if (b.phase === "rest") {
      // Keep going while it's working.
      if (b.landed && !m.heavy && b.chain < 3 && b.s > 0.05 && foe.state === "hurt" && this.r() < 0.45) {
        b.chain++;
        const next: MoveId = b.chain === 1 ? "cross" : this.r() < 0.55 ? "kick" : "uppercut";
        b.vx = b.face * 210;
        return this.attack(b, next);
      }
      if (b.s >= m.rest) {
        b.think = Math.max(b.think, between(this.r, 0.05, 0.3));
        this.go(b, "idle");
      }
    }
  }

  private strike(b: Body, foe: Body, move: MoveId, x: number, y: number) {
    const m = MOVES[move];
    const more = !!m.hits && b.shots < m.hits - 1;
    if (foe.state === "block" && foe.face !== b.face) {
      if (foe.who.id === "clawed" && this.r() < 0.4) {
        // A firm but respectful refusal.
        this.events.push({ type: "refuse", x, y, side: foe.side });
        foe.mute = 0;
        this.speak(foe, "I can’t help with that.");
        b.vx = -b.face * 620;
        b.safe = 0;
        this.go(b, "hurt");
        this.wound(b, 4, move);
        this.stop = 0.09;
        return;
      }
      this.events.push({ type: "block", x, y, side: foe.side });
      this.wound(foe, m.dmg * 0.2, move);
      foe.vx = b.face * m.kx * 0.8;
      this.stop = 0.04;
      return;
    }
    let dmg = m.dmg * b.who.power * between(this.r, 0.85, 1.15) * (this.sudden ? 1.6 : 1) * (b.sorry ? 1.4 : 1);
    if (foe.state === "air") dmg *= 0.7;
    b.meter = Math.min(100, b.meter + (special(move) ? 0 : dmg * 2.6));
    const from = m.shot ? Math.sign(foe.x - b.x) || b.face : b.face;
    this.hurt(foe, dmg, more ? 90 * from : m.kx * from, more ? 0 : m.ky ?? 0, !!m.heavy || (!!m.hits && !more), move, x, y);
    if (m.stun && !this.loser && foe.y <= 1) {
      foe.y = foe.vy = foe.vx = 0;
      this.go(foe, "stunned");
      foe.s = 1.9 - m.stun;
      this.events.push({ type: "stun", side: foe.side, x: foe.x, y: 210, by: move });
    }
    this.say(b, "land", 0.13);
  }

  private wound(b: Body, dmg: number, cause: Cause) {
    b.hp = Math.max(0, b.hp - dmg);
    if (b.hp > 0 || this.loser) return;
    this.loser = b;
    this.cause = cause;
    this.events.push({ type: "ko", side: b.side, cause });
    b.mute = 0;
    this.say(b, "lose");
    if (b.state !== "air") {
      this.go(b, "air");
      b.vy = Math.max(b.vy, 700);
      b.y = Math.max(b.y, 1);
      b.spin = -b.face * 9;
      b.bounces = 0;
    }
  }

  private hurt(b: Body, dmg: number, kx: number, ky: number, heavy: boolean, cause: Cause, x: number, y: number) {
    // Winding up a special shrugs off small hits.
    const braced = b.state === "move" && special(b.move) && b.phase === "wind" && !heavy;
    b.meter = Math.min(100, b.meter + dmg * 2.6);
    if (b.state === "grab") {
      // Whoever they were holding gets away.
      const other = this.foe(b);
      this.go(other, "air");
      other.vy = 200;
      other.bounces = 1;
    }
    const was = b.hp;
    if (!braced) {
      b.vx = kx;
      if (ky || b.y > 0 || b.hp - dmg <= 0) {
        this.go(b, "air");
        b.vy = b.hp - dmg <= 0 ? Math.max(780, ky) : Math.max(ky, 260);
        b.y = Math.max(b.y, 1);
        b.spin = -Math.sign(kx || 1) * between(this.r, 6, 12);
        b.bounces = 0;
      } else this.go(b, "hurt");
    }
    this.stop = heavy ? 0.1 : 0.045;
    this.events.push({ type: "hit", x, y, dmg, heavy, side: b.side, cause });
    this.wound(b, dmg, cause);
    if (was >= 30 && b.hp < 30 && b.hp > 0) {
      b.mute = 0;
      this.say(b, "low");
    } else this.say(b, "hurt", 0.12);
  }

  private fly(q: Thing, dt: number) {
    q.age += dt;
    q.x += q.vx * dt;
    q.rot += q.spin * dt;
    const touching = (b: Body, rx: number, ry: number) => !q.hit[b.side] && Math.abs(b.x - q.x) < rx && Math.abs(b.y + 90 - q.y) < ry && b.safe <= 0 && b.state !== "held";
    if (q.move) {
      const own = MOVES[q.move].shot!;
      if (q.kind === "cria") q.y = 40 + Math.abs(Math.sin(q.age * 9)) * 34;
      else {
        if (own.vy) q.vy -= GRAVITY * 0.42 * dt;
        q.y += q.vy * dt;
      }
      // Forks fall out with each other before they get there.
      const over = q.y < 0 || (q.fake && q.kind === "cria" && q.age > 0.32);
      const b = this.f[q.from ? 0 : 1];
      const hit = touching(b, 58, 112) && b.state !== "down" && b.state !== "ko";
      if (q.fake ? hit || over : over) {
        if (q.fake) this.events.push({ type: "poof", side: b.side, x: q.x, y: q.y + 20, text: q.kind === "cria" ? "merge conflict" : "source not found" });
        q.dead = true;
      } else if (hit) {
        q.dead = true;
        if (!this.loser) this.strike(this.foe(b), b, q.move, q.x, q.y + (q.kind === "cria" ? 40 : 0));
      }
      if (Math.abs(q.x) > this.half + 300) q.dead = true;
      return;
    }
    if (q.kind === "runner") {
      q.y = Math.abs(Math.sin(q.age * 11)) * 26;
      if (Math.sign(q.vx) * q.x > this.half + 700) q.dead = true;
      if (!this.loser) for (const b of this.f)
        if (touching(b, 62, 130) && b.state !== "down") {
          q.hit[b.side] = true;
          this.hurt(b, 4, q.vx * 0.55, 560, true, "stampede", b.x, 70);
          // One trampling is enough.
          for (const o of this.things) if (o.kind === "runner") o.hit[b.side] = true;
        }
      return;
    }
    q.vy -= GRAVITY * 0.75 * dt;
    if (q.kind === "token") q.vy = Math.max(q.vy, -430);
    q.y += q.vy * dt;
    const floor = q.kind === "token" ? 30 : 34;
    if (q.y < floor) {
      q.y = floor;
      if (q.kind === "sheep") {
        // Dusts itself off and leaves.
        if (q.vy < -300) q.vy *= -0.45;
        else {
          q.vy = 230;
          q.rot = 0;
          q.spin = 0;
          q.vx = (q.x < 0 ? -1 : 1) * 260;
          q.hit = [true, true];
        }
      } else if (q.kind === "sign") {
        if (q.hit[0] && q.hit[1]) q.vy = 0;
        else {
          this.events.push({ type: "land", x: q.x, hard: 900 });
          q.hit = [true, true];
          q.age = 0;
        }
        q.vy = 0;
        if (q.age > 0.8) q.dead = true;
      } else q.vy = Math.abs(q.vy) > 80 ? Math.abs(q.vy) * 0.5 : 0;
    }
    if (q.kind === "sheep" && Math.abs(q.x) > this.half + 300) q.dead = true;
    if (q.kind === "token" && q.age > 12) q.dead = true;
    if (this.loser) return;
    for (const b of this.f) {
      if (q.kind === "token") {
        if (b.state !== "ko" && b.state !== "down" && b.state !== "air" && Math.abs(b.x - q.x) < 54 && q.y < b.y + 200 && !q.dead) {
          q.dead = true;
          b.meter = Math.min(100, b.meter + 60);
          b.hp = Math.min(HP, b.hp + 5);
          this.events.push({ type: "pickup", side: b.side, x: b.x, y: 200 });
        }
      } else if (touching(b, 72, 116) && b.state !== "down") {
        q.hit[b.side] = true;
        if (q.kind === "sheep") {
          this.hurt(b, 8, (b.x >= q.x ? 1 : -1) * 420, 420, true, "sheep", q.x, q.y);
          q.vy = 620;
          q.vx = (b.x >= q.x ? -1 : 1) * 220;
        } else {
          this.hurt(b, 5, 0, 0, false, "sign", q.x, q.y);
          if (!this.loser) {
            b.y = 0;
            b.vx = b.vy = b.rot = 0;
            this.go(b, "stunned");
            this.events.push({ type: "stun", side: b.side, x: b.x, y: 210 });
          }
          q.vy = 260;
          q.spin = 7;
        }
      }
    }
  }
}
