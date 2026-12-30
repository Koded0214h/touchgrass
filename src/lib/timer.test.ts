import assert from "node:assert/strict";
import { test } from "node:test";
import { clock, idle, parse, pause, progress, remaining, resume, settle, start } from "./timer.ts";

const T0 = 1_800_000_000_000;
const MIN = 60_000;

test("counts down from wall-clock time, however rarely it is read", () => {
  const t = start(5, T0);
  assert.equal(remaining(t, T0), 5 * MIN);
  assert.equal(remaining(t, T0 + 4 * MIN), MIN);
  assert.equal(progress(t, T0 + 4 * MIN), 0.8);
});

test("pause holds the remaining time and resume continues from it", () => {
  const p = pause(start(10, T0), T0 + 3 * MIN);
  assert.equal(remaining(p, T0 + 500 * MIN), 7 * MIN);
  const r = resume(p, T0 + 500 * MIN);
  assert.equal(remaining(r, T0 + 501 * MIN), 6 * MIN);
});

test("survives a refresh without restarting", () => {
  const saved = JSON.stringify(start(15, T0));
  assert.equal(remaining(parse(saved), T0 + 6 * MIN), 9 * MIN);
});

test("finishes while the tab was closed, and forgets breaks from long ago", () => {
  const t = start(5, T0);
  assert.equal(settle(t, T0 + 5 * MIN - 1).status, "running");
  assert.equal(settle(t, T0 + 5 * MIN).status, "done");
  assert.equal(settle(t, T0 + 20 * MIN).status, "done");
  assert.equal(settle(t, T0 + 66 * MIN).status, "idle");
});

test("pausing an expired timer does nothing", () => {
  const t = start(5, T0);
  assert.equal(pause(t, T0 + 6 * MIN), t);
});

test("a clock that moves backwards never shows more than the full duration", () => {
  assert.equal(remaining(start(5, T0), T0 - 60 * MIN), 5 * MIN);
});

test("ignores malformed storage", () => {
  for (const bad of [null, "", "{", "[]", "7", '{"status":"running"}', '{"status":"running","duration":"5","endsAt":1}', '{"status":"paused","duration":5,"left":9}'])
    assert.deepEqual(parse(bad), idle);
});

test("formats the clock", () => {
  assert.equal(clock(30 * MIN), "30:00");
  assert.equal(clock(61_000), "01:01");
  assert.equal(clock(1), "00:01");
  assert.equal(clock(0), "00:00");
});
