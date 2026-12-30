import assert from "node:assert/strict";
import { test } from "node:test";
import { advance, draw, match } from "./cup.ts";
import { type FighterId, ROSTER } from "./fighters.ts";
import { Sim } from "./sim.ts";

const DT = 1 / 60;
function fight(a: FighterId, b: FighterId, seed: number, half = 500, meddle?: (s: Sim, n: number) => void) {
  const s = new Sim(a, b, seed, half);
  s.on = true;
  let n = 0;
  for (; n < 60 * 150 && !s.loser; n++) {
    meddle?.(s, n);
    s.step(DT);
    s.events.length = 0;
    for (const q of s.f) {
      if (!(Number.isFinite(q.x) && q.y >= 0 && Math.abs(q.x) <= half)) assert.fail(`lost ${q.who.name} at ${q.x},${q.y}`);
      if (!(q.hp >= 0 && q.hp <= 100)) assert.fail(`${q.who.name} has ${q.hp} health`);
    }
  }
  return { s, secs: n * DT };
}

test("every pairing ends in good time, and nobody is hopeless", () => {
  const wins: Record<string, number> = {};
  const secs: number[] = [];
  const each = 36;
  let worst = { odds: 0.5, who: "" };
  for (const a of ROSTER)
    for (const b of ROSTER) {
      if (a >= b) continue;
      let won = 0;
      for (let i = 0; i < each; i++) {
        // Swap corners, so standing on the left can't be the reason.
        const [l, r] = i % 2 ? [a, b] : [b, a];
        const f = fight(l, r, i * 7919 + a.length * 31 + b.length, i % 3 ? 500 : 320);
        assert.ok(f.s.loser, `${a} against ${b} never ended`);
        secs.push(f.secs);
        if (f.s.loser.who.id === b) won++;
      }
      wins[a] = (wins[a] ?? 0) + won;
      wins[b] = (wins[b] ?? 0) + each - won;
      if (Math.abs(won / each - 0.5) > Math.abs(worst.odds - 0.5)) worst = { odds: won / each, who: `${a} against ${b}` };
    }
  secs.sort((x, y) => x - y);
  const at = (p: number) => secs[Math.floor(p * secs.length)];
  const rate = Object.fromEntries(ROSTER.map((id) => [id, wins[id] / (each * (ROSTER.length - 1))]));
  console.log(`${secs.length} fights, seconds p5/p50/p95 ${at(0.05).toFixed(0)}/${at(0.5).toFixed(0)}/${at(0.95).toFixed(0)}. Most lopsided: ${worst.who} ${(worst.odds * 100).toFixed(0)}%`);
  console.log(ROSTER.map((id) => `${id} ${(rate[id] * 100).toFixed(0)}%`).join("  "));
  assert.ok(at(0.05) > 13 && at(0.95) < 65, "too short or too long");
  for (const id of ROSTER) assert.ok(rate[id] > 0.4 && rate[id] < 0.6, `${id} wins ${rate[id]}`);
});

test("the same seed gives the same fight", () => {
  const a = fight("gemini", "llama", 42), b = fight("gemini", "llama", 42);
  assert.deepEqual([a.secs, a.s.f[0].hp, a.s.f[1].hp], [b.secs, b.s.f[0].hp, b.s.f[1].hp]);
});

test("throwing sheep at one side helps the other, without deciding it", () => {
  const n = 200;
  const won = Array.from({ length: n }, (_, i) => fight("clawed", "chad", i + 1, 500, (s, k) => k % 30 === 0 && s.toss("sheep", s.f[1].x))).filter((r) => r.s.loser?.side === 1).length / n;
  console.log(`${(won * 100).toFixed(0)}% with sheep support`);
  assert.ok(won > 0.62 && won < 0.98);
});

test("you can only throw what you have", () => {
  const s = new Sim("clawed", "chad", 1);
  assert.equal(s.toss("sheep", 0), false, "not before the bell");
  s.on = true;
  assert.deepEqual([1, 2, 3].map(() => s.toss("token", 0)), [true, true, false]);
});

test("winning three in a row takes the cup", () => {
  let cup = draw("gemini", 7);
  assert.equal(new Set(cup.rounds[0]).size, 8);
  for (let i = 0; i < 3; i++) {
    assert.equal(match(cup)![0], "gemini");
    cup = advance(cup, true, 100 + i);
  }
  assert.deepEqual(cup.rounds.map((r) => r.length), [8, 4, 2, 1]);
  assert.equal(cup.rounds[3][0], "gemini");
  assert.equal(match(cup), null);
});

test("losing plays the rest of the cup without you", () => {
  const cup = draw("clip", 3);
  const [, rival] = match(cup)!;
  const end = advance(cup, false, 9);
  assert.deepEqual(end.rounds.map((r) => r.length), [8, 4, 2, 1]);
  assert.ok(end.rounds[1].includes(rival) && !end.rounds[1].includes("clip"));
  for (let i = 1; i < 4; i++) for (const id of end.rounds[i]) assert.ok(end.rounds[i - 1].includes(id));
});
