import * as THREE from "three";
import type { DreamKit } from "@/scenes/dream";
import type { Scene } from "@/scenes/types";
import { between, clamp, lerp, pick, rng } from "@/scenes/util";
import type { GameFactory } from "./types";

const SIGNS = ["429", "quick call?", "standup", "merge conflict", "LGTM?", "per my last email"];
const FAR = -130;
interface Item { o: THREE.Object3D; kind: "isle" | "sign" | "token"; r: number; live: boolean; done: boolean; spin: THREE.Vector3; vel: THREE.Vector3; k: number }

/** Ride the whale. Tokens are good, meetings are not, and a barrel roll solves most things. */
export const createWhaleRide: GameFactory = (env) => {
  const kit = (env.scene as Scene & { kit: DreamKit }).kit;
  const r = rng(Date.now());
  const root = new THREE.Group();
  const items: Item[] = [];
  const add = (o: THREE.Object3D, kind: Item["kind"], rad: number) => {
    o.visible = false;
    root.add(o);
    items.push({ o, kind, r: rad, live: false, done: false, spin: new THREE.Vector3(), vel: new THREE.Vector3(), k: r() * 9 });
  };
  for (let i = 0; i < 8; i++) {
    const q = 1.7 + (i % 4) * 0.5;
    const g = new THREE.Group();
    g.add(kit.island(q, q * 1.45, 20 + i), kit.lawn(q, 20 + i, Math.round(q * q * 170), 0.42));
    if (i % 3) { const t = kit.tree(0.75 + (i % 3) * 0.2, 60 + i); t.position.y = kit.height(0, 0, q, 20 + i) - 0.05; g.add(t); }
    add(g, "isle", q);
  }
  for (let i = 0; i < 9; i++) {
    const cv = document.createElement("canvas");
    cv.width = 512; cv.height = 256;
    const c = cv.getContext("2d")!;
    const text = SIGNS[i % SIGNS.length];
    c.fillStyle = "#fff3dc"; c.fillRect(0, 0, 512, 256);
    c.fillStyle = i % SIGNS.length === 0 ? "#d9402e" : "#e8674f"; c.beginPath(); c.roundRect(16, 16, 480, 224, 26); c.fill();
    c.fillStyle = "#fff3dc"; c.textAlign = "center"; c.textBaseline = "middle";
    let size = 170;
    do c.font = `${size}px Itim, sans-serif`; while (c.measureText(text).width > 430 && (size -= 6) > 20);
    c.fillText(text, 256, 134);
    const map = new THREE.CanvasTexture(cv);
    map.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.Group();
    const side = new THREE.MeshBasicMaterial({ color: "#fff3dc", toneMapped: false });
    const face = new THREE.MeshBasicMaterial({ map, toneMapped: false });
    g.add(new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.3, 0.3), [side, side, side, side, face, face]));
    add(g, "sign", 2.3);
  }
  const gold = new THREE.MeshStandardMaterial({ color: "#ffcf3f", emissive: "#d98a10", emissiveIntensity: 0.55, roughness: 0.4 });
  const coin = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 20).rotateX(Math.PI / 2);
  for (let i = 0; i < 34; i++) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(coin, gold));
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit.halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.45 }));
    glow.scale.setScalar(1.9);
    g.add(glow);
    add(g, "token", 0.5);
  }
  // Streaks that sell the speed.
  const LINES = 70;
  const seg = new Float32Array(LINES * 6);
  const lines = Array.from({ length: LINES }, () => ({ x: between(r, -26, 26), y: between(r, -7, 17), z: between(r, FAR, 8) }));
  const streaks = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: "#fffbe8", transparent: true, opacity: 0.55, fog: false }));
  streaks.geometry.setAttribute("position", new THREE.BufferAttribute(seg, 3));
  streaks.frustumCulled = false;
  root.add(streaks);

  let w = 1, h = 1;
  let on = false, begun = false;
  let clock = 0, dist = 0, bonus = 0, lives = 3, safe = 0, roll = 0, cool = 0, over = 0, shake = 0, gap = 0, shown = -1, beat = 0;
  const pos = new THREE.Vector2(0, 1), aim = new THREE.Vector2(0, 1), vel = new THREE.Vector2();
  const held = new Set<string>();
  let press: { x: number; y: number; at: number } | null = null;
  const reach = () => ({ x: clamp((w / h) * 5.4, 3, 8), y: 4 });
  const tell = () => env.stat(`${lives} ${lives === 1 ? "life" : "lives"}`);
  const screen = () => {
    const v = kit.whale.position.clone().project(kit.camera);
    return [(v.x * 0.5 + 0.5) * w, (-v.y * 0.5 + 0.5) * h - 110] as const;
  };

  function spawn(kind: Item["kind"], x: number, y: number, z = FAR) {
    const it = items.find((q) => !q.live && q.kind === kind);
    if (!it) return;
    it.live = true; it.done = false;
    it.o.visible = true;
    it.o.position.set(x, y, z);
    it.o.rotation.set(0, kind === "isle" ? r() * 6 : 0, 0);
    it.vel.set(0, 0, 0); it.spin.set(0, 0, 0);
  }
  function wave() {
    const lim = reach();
    const hard = clamp(clock / 60);
    const x = between(r, -lim.x, lim.x), y = between(r, -2.2, 4.4);
    const p = r();
    if (p < 0.4) spawn("isle", x, y);
    else if (p < 0.72) spawn("sign", x, y);
    else { spawn("isle", x, y); spawn("sign", x > 0 ? x - between(r, 6, 8) : x + between(r, 6, 8), between(r, -1.5, 4)); }
    if (r() < 0.25 + hard * 0.55) spawn(r() < 0.5 ? "isle" : "sign", between(r, -lim.x, lim.x), between(r, -2, 4), FAR - 9);
    if (r() < 0.75) {
      const tx = between(r, -lim.x, lim.x) * 0.8, ty = between(r, -1.4, 4), a = r() * 6;
      for (let i = 0; i < 6; i++) spawn("token", tx + Math.sin(a + i * 0.5) * 1.6, ty + Math.cos(a + i * 0.5) * 1, FAR - 16 - i * 2.6);
    }
  }

  function restart() {
    if (!on) {
      on = true;
      kit.scene.add(root);
      kit.idle.forEach((o) => (o.visible = false));
    }
    items.forEach((q) => { q.live = false; q.o.visible = false; });
    clock = dist = bonus = safe = roll = cool = over = shake = gap = 0;
    lives = 3; shown = -1; begun = false;
    pos.set(0, 1); aim.set(0, 1); vel.set(0, 0);
    env.score(0);
    tell();
  }

  function spin() {
    if (roll > 0 || cool > 0 || over) return;
    roll = 0.75; cool = 1.25;
    env.sound("whoosh");
  }

  function hit(q: Item) {
    if (roll > 0 && q.kind === "sign") {
      // Straight through.
      q.done = true;
      q.vel.set(between(r, -14, 14), between(r, 8, 18), -30);
      q.spin.set(between(r, -9, 9), between(r, -9, 9), between(r, -9, 9));
      bonus += 50; shake = 0.5;
      env.sound("thud");
      if (r() < 0.4) env.say(pick(r, ["Meeting declined.", "Retry successful.", "Marked as read.", "+50"]), ...screen());
      return;
    }
    if (safe > 0 || roll > 0) return;
    q.done = true;
    lives--; safe = 1.6; shake = 1.1;
    env.sound(lives ? "thud" : "fail");
    env.say(q.kind === "isle" ? pick(r, ["You found grass. With your face.", "Touched grass at speed."]) : pick(r, ["You have been rate limited.", "This could have been an email.", "You’re on mute."]), ...screen());
    tell();
    if (lives <= 0) over = 1.7;
  }

  function frame(t: number, dt: number) {
    clock += dt;
    const lim = reach();
    if (held.size) {
      aim.x = clamp(aim.x + ((held.has("ArrowRight") ? 1 : 0) - (held.has("ArrowLeft") ? 1 : 0)) * 15 * dt, -lim.x, lim.x);
      aim.y = clamp(aim.y + ((held.has("ArrowUp") ? 1 : 0) - (held.has("ArrowDown") ? 1 : 0)) * 12 * dt, 1 - lim.y, 1 + lim.y);
    }
    const speed = over ? 12 : lerp(30, 74, clamp(clock / 75)) + (roll > 0 ? 14 : 0);
    dist += speed * dt;
    kit.run.value = dist;
    kit.time.value = t;
    kit.setLight(clamp(Math.sin(clock / 28 - 0.6) * 0.75 + 0.42));
    safe = Math.max(0, safe - dt); roll = Math.max(0, roll - dt); cool = Math.max(0, cool - dt);
    shake *= Math.pow(0.015, dt);

    vel.x += ((aim.x - pos.x) * 62 - vel.x * 11) * dt;
    vel.y += ((aim.y - pos.y) * 62 - vel.y * 11) * dt;
    pos.x += vel.x * dt; pos.y += vel.y * dt;
    if (over > 0) { aim.y = -7; }

    beat += dt * (3.4 + speed * 0.09);
    kit.swim(t * 3, beat);
    const p = 1 - roll / 0.75;
    kit.whale.scale.setScalar(0.62);
    kit.whale.position.set(pos.x, pos.y, 0);
    kit.whale.rotation.set(vel.x * 0.055 + (roll > 0 ? (p * p * (3 - 2 * p)) * Math.PI * 2 * (vel.x < 0 ? -1 : 1) : 0), Math.PI / 2 - vel.x * 0.03, vel.y * 0.035, "YZX");
    kit.whale.visible = safe <= 0 || Math.sin(t * 40) > -0.3;

    if (!over) {
      gap -= speed * dt;
      if (gap <= 0) { wave(); gap = lerp(25, 19, clamp(clock / 60)); }
    }
    for (const q of items) {
      if (!q.live) continue;
      q.o.position.z += speed * dt;
      q.o.position.addScaledVector(q.vel, dt);
      q.o.rotation.x += q.spin.x * dt; q.o.rotation.y += q.spin.y * dt; q.o.rotation.z += q.spin.z * dt;
      if (q.kind === "token") {
        q.o.rotation.y = t * 4 + q.k;
        const d = Math.hypot(q.o.position.x - pos.x, q.o.position.y - pos.y);
        if (Math.abs(q.o.position.z) < 5 && d < 3) { q.o.position.x += (pos.x - q.o.position.x) * dt * 9; q.o.position.y += (pos.y - q.o.position.y) * dt * 9; }
        if (Math.abs(q.o.position.z) < 1.8 && d < 1.45 && !over) { q.live = q.o.visible = false; bonus += 10; env.sound("coin"); continue; }
      } else if (!q.done && !over && q.o.position.z > -1.6 && q.o.position.z < 1.4) {
        const dx = Math.abs(q.o.position.x - pos.x), dy = pos.y - q.o.position.y;
        if (q.kind === "isle" ? dx < q.r * 0.8 + 0.45 && dy < 0.8 && dy > -q.r * 1.1 - 0.4 : dx < 2.3 + 0.35 && Math.abs(dy) < 1.15 + 0.4) hit(q);
      }
      if (q.o.position.z > 14 || q.o.position.y > 40) q.live = q.o.visible = false;
    }
    lines.forEach((l, i) => {
      l.z += speed * 1.25 * dt;
      if (l.z > 9) { l.z = FAR; l.x = between(r, -26, 26); l.y = between(r, -7, 17); }
      seg.set([l.x, l.y, l.z, l.x, l.y, l.z - speed * 0.05], i * 6);
    });
    streaks.geometry.attributes.position.needsUpdate = true;

    const cam = kit.camera;
    const tall = w / h < 1;
    cam.fov = (tall ? 66 : 52) + speed * 0.16;
    cam.updateProjectionMatrix();
    cam.position.set(pos.x * 0.62 + Math.sin(t * 77) * shake * 0.5, pos.y * 0.6 + 2.5 + Math.cos(t * 91) * shake * 0.5, tall ? 11 : 8.4);
    cam.lookAt(pos.x * 0.75, pos.y * 0.7 + 0.6, -16);
    cam.rotateZ(-vel.x * 0.006);
    kit.sky.position.copy(cam.position);
    kit.moon.position.set(-15, 17, -92);
    kit.renderer.render(kit.scene, cam);

    if (!over) { const s = Math.round(dist / 4) + bonus; if (s !== shown) env.score((shown = s)); }
    else if (over > 0 && (over -= dt) <= 0) { over = -1; env.over(shown); }
  }

  const point = (x: number, y: number) => {
    if (over) return;
    const lim = reach();
    aim.set(clamp(((x / w) * 2 - 1) * 1.35, -1, 1) * lim.x, 1 + clamp((1 - (y / h) * 2) * 1.35, -1, 1) * lim.y);
    if (!begun && clock > 1.2) { begun = true; env.begun(); }
  };
  return {
    resize(nw, nh) { w = nw; h = nh; },
    restart, frame,
    move: point,
    down(x, y) { press = { x, y, at: performance.now() }; point(x, y); },
    up(x, y) {
      if (press && performance.now() - press.at < 240 && Math.hypot(x - press.x, y - press.y) < 14) spin();
      press = null;
    },
    key(code, down) {
      if (code === "Space" && down) spin();
      if (code.startsWith("Arrow")) { if (down) { held.add(code); if (!begun) { begun = true; env.begun(); } } else held.delete(code); }
    },
    stop() {
      on = false;
      held.clear();
      kit.scene.remove(root);
      kit.idle.forEach((o) => (o.visible = true));
      kit.whale.visible = true;
      kit.whale.scale.setScalar(1);
      kit.run.value = 0;
    },
  };
};
