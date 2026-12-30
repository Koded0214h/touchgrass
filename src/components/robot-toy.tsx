"use client";

import { useEffect, useRef } from "react";
import { ambience } from "@/audio/ambience";
import { type Mood, drawRobot } from "@/games/robot";
import { useStill } from "@/lib/store";
import { murmur } from "./murmurs";

const LINES = [
  "You’re absolutely right to throw me.",
  "Great throw! Would you like me to refactor it?",
  "I apologise for the confusion.",
  "Is this about the tests I deleted?",
  "I was only out of tokens!",
  "Let me try a different approaaaach",
  "This is not in my system prompt.",
  "Wheee. I mean: certainly!",
];
const SIZE = 150;

/** The agent, sitting on the headline. Grab it. Throw it. It had it coming. */
export function RobotToy() {
  const ref = useRef<HTMLCanvasElement>(null);
  const still = useStill();

  useEffect(() => {
    const cv = ref.current!;
    const area = cv.parentElement!;
    const c = cv.getContext("2d")!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = cv.height = SIZE * dpr;
    let raf = 0, prev = 0, t = 0, n = 0, dizzy = 0, squash = 0, idle = 0;
    let held: { dx: number; dy: number } | null = null;
    let trail: { x: number; y: number; at: number }[] = [];
    const b = { x: 0, y: 0, vx: 0, vy: 0, rot: 0, spin: 0 };
    let W = 0, H = 0, k = 1;
    let perch = { x0: 0, x1: 0, y: 0 };

    const measure = () => {
      W = area.clientWidth;
      H = area.clientHeight;
      k = Math.max(0.62, Math.min(1.15, W / 1150));
      const el = area.querySelector("[data-perch]")!;
      const box = document.createRange();
      box.selectNodeContents(el);
      const q = box.getBoundingClientRect(), a = area.getBoundingClientRect();
      const size = parseFloat(getComputedStyle(el).fontSize);
      const mid = (q.top + q.bottom) / 2 - a.top;
      // Top of the round letters.
      perch = { x0: q.left - a.left, x1: q.right - a.left, y: mid - size * 0.185 };
    };
    const seat = () => {
      Object.assign(b, { x: perch.x0 + (perch.x1 - perch.x0) * 0.79, y: perch.y - 38 * k, vx: 0, vy: 0, rot: 0, spin: 0 });
    };
    const say = () => murmur.shout(LINES[n++ % LINES.length], b.x, b.y - 30);

    const paint = () => {
      const mood: Mood = held ? "panic" : dizzy > 0 ? "dizzy" : Math.hypot(b.vx, b.vy) > 260 ? "panic" : idle > 14 ? "asleep" : "smug";
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, SIZE, SIZE);
      c.translate(SIZE / 2, SIZE / 2);
      c.rotate(b.rot);
      c.scale(k * (1 + squash * 0.22), k * (1 - squash * 0.25));
      drawRobot(c, t, mood, held || Math.hypot(b.vx, b.vy) > 200 ? 1 : 0);
      cv.style.transform = `translate(${b.x - SIZE / 2}px, ${b.y - SIZE / 2}px)`;
    };
    const land = (hard: number) => {
      if (hard < 240) return;
      squash = 1;
      dizzy = Math.max(dizzy, 0.9);
      ambience.effect(hard > 700 ? "boing" : "thud");
    };
    const step = (dt: number) => {
      const was = b.y;
      b.vy += 1900 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.spin * dt;
      const r = 38 * k;
      if (b.x < r) { b.x = r; land(Math.abs(b.vx)); b.vx = Math.abs(b.vx) * 0.7; b.spin *= -0.8; }
      if (b.x > W - r) { b.x = W - r; land(Math.abs(b.vx)); b.vx = -Math.abs(b.vx) * 0.7; b.spin *= -0.8; }
      const rest = (y: number) => {
        b.y = y;
        if (b.vy > 130) { land(b.vy); b.vy *= -0.56; b.vx *= 0.82; b.spin = b.vx / 55; }
        else {
          b.vy = 0;
          b.vx *= Math.pow(0.02, dt);
          const up = Math.round(b.rot / (Math.PI * 2)) * Math.PI * 2;
          b.rot += (up - b.rot) * Math.min(1, dt * 9);
          b.spin = 0;
        }
      };
      const seatY = perch.y - r;
      if (b.vy >= 0 && was <= seatY + 2 && b.y >= seatY && b.x > perch.x0 && b.x < perch.x1) rest(seatY);
      else if (b.y > H * 0.7 - r * 0.3) rest(H * 0.7 - r * 0.3);
    };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.032, (now - prev) / 1000);
      prev = now;
      t += dt;
      idle += dt;
      dizzy = Math.max(0, dizzy - dt);
      squash = Math.max(0, squash - dt * 5);
      if (!held) step(dt);
      else b.rot += (Math.sin(t * 9) * 0.25 - b.rot) * Math.min(1, dt * 10);
      paint();
    };

    const down = (e: PointerEvent) => {
      e.stopPropagation();
      e.preventDefault();
      cv.setPointerCapture(e.pointerId);
      const a = area.getBoundingClientRect();
      held = { dx: b.x - (e.clientX - a.left), dy: b.y - (e.clientY - a.top) };
      trail = [];
      idle = 0;
      cv.style.cursor = "grabbing";
    };
    const move = (e: PointerEvent) => {
      if (!held) return;
      const a = area.getBoundingClientRect();
      b.x = e.clientX - a.left + held.dx;
      b.y = e.clientY - a.top + held.dy;
      trail.push({ x: b.x, y: b.y, at: performance.now() });
      if (trail.length > 12) trail.shift();
      if (still) paint();
    };
    const up = () => {
      if (!held) return;
      held = null;
      cv.style.cursor = "grab";
      const now = performance.now();
      const from = trail.find((p) => now - p.at < 90);
      const to = trail.at(-1);
      const secs = from && to ? Math.max(0.016, (to.at - from.at) / 1000) : 1;
      const cap = (v: number) => Math.max(-2600, Math.min(2600, v));
      b.vx = from && to ? cap((to.x - from.x) / secs) : 0;
      // A plain click still pops it into the air.
      b.vy = from && to && trail.length > 2 ? cap((to.y - from.y) / secs) : -760;
      b.spin = b.vx / 70 + (trail.length > 2 ? 0 : 6);
      if (still) { seat(); paint(); }
      say();
    };
    const resized = () => { measure(); if (!held) seat(); paint(); };

    measure();
    seat();
    paint();
    void document.fonts?.ready.then(resized);
    const ro = new ResizeObserver(resized);
    ro.observe(area);
    if (!still) raf = requestAnimationFrame((now) => { prev = now; loop(now); });
    cv.addEventListener("pointerdown", down);
    cv.addEventListener("pointermove", move);
    cv.addEventListener("pointerup", up);
    cv.addEventListener("pointercancel", up);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      cv.removeEventListener("pointerdown", down);
      cv.removeEventListener("pointermove", move);
      cv.removeEventListener("pointerup", up);
      cv.removeEventListener("pointercancel", up);
    };
  }, [still]);

  return <canvas ref={ref} data-ui aria-hidden className="absolute top-0 left-0 cursor-grab touch-none" style={{ width: SIZE, height: SIZE }} />;
}
