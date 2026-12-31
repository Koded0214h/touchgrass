import assert from "node:assert/strict";
import { test } from "node:test";
import { crescent, moonPhase, skyAt } from "./sky.ts";

const at = (h: number) => skyAt(new Date(2026, 5, 1), h);

test("the sky follows the clock", () => {
  assert.deepEqual([at(12.5).dusk, at(12.5).night], [0, 0]);
  assert.deepEqual([at(1).dusk, at(1).night], [1, 1]);
  assert.ok(at(18.4).warm > 0.8 && at(6.6).warm > 0.8, "golden at both ends of the day");
  assert.ok(at(12.5).sun.up > 0.99 && at(0.5).moon.up > 0.99);
  assert.ok(at(9).sun.x < 0.5 && at(16).sun.x > 0.5, "rises on one side and sets on the other");
  assert.ok(at(20).moon.x < 0.5 && at(5).moon.x > 0.5);
  assert.ok(at(20).moon.up > 0 && at(5).moon.up > 0);
  assert.equal(skyAt(new Date(2026, 5, 1, 22, 30)).moon.x, at(22.5).moon.x);
});

test("nothing jumps from one minute to the next, midnight included", () => {
  for (let m = 0; m < 1440; m++) {
    const [a, b] = [at(m / 60), at(((m + 1) % 1440) / 60)];
    assert.ok(Math.abs(a.dusk - b.dusk) < 0.02 && Math.abs(a.night - b.night) < 0.03, `at minute ${m}`);
    if (a.moon.up > 0) assert.ok(Math.abs(a.moon.x - b.moon.x) < 0.01);
  }
});

test("the moon is in the right phase", () => {
  const near = (iso: string, want: number) => {
    const d = Math.abs(moonPhase(new Date(iso)) - want);
    assert.ok(Math.min(d, 1 - d) < 0.03, `${iso} was ${moonPhase(new Date(iso))}`);
  };
  near("2024-01-11T11:57Z", 0);
  near("2024-01-25T17:54Z", 0.5);
  near("2024-04-08T18:21Z", 0);
  near("2025-03-14T06:55Z", 0.5);
});

test("a full moon is all lit and a half moon is half", () => {
  const area = (phase: number) => {
    const p = crescent(1, phase, 60);
    return Math.abs(p.reduce((sum, [x, y], i) => { const [q, r] = p[(i + 1) % p.length]; return sum + x * r - q * y; }, 0)) / 2 / Math.PI;
  };
  assert.ok(area(0.5) > 0.99);
  for (const q of [0.25, 0.75]) assert.ok(Math.abs(area(q) - 0.5) < 0.01);
  assert.ok(area(0.06) < 0.05 && area(0.94) < 0.05);
  assert.ok(crescent(1, 0.25)[7][0] > 0.9 && crescent(1, 0.75)[7][0] < -0.9, "waxing is lit on the right");
});
