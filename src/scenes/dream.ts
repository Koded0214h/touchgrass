import * as THREE from "three";
import { type Sky, skyNow } from "./sky";
import type { Scene, SceneEnv, Spot } from "./types";
import { TAU, between, clamp, lerp, noise, pick, rng } from "./util";

// Custom shaders below write display-ready sRGB directly.
const NOISE = /* glsl */ `
float hash(vec2 p){ // integer maths, so every GPU agrees on every lattice point
  uint n = uint(int(floor(p.x))) * 374761393u + uint(int(floor(p.y))) * 668265263u;
  n = (n ^ (n >> 13u)) * 1274126177u; n ^= n >> 16u;
  return float(n & 0xffffu) / 65535.;
}
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}`;

const n2 = (x: number, z: number) => noise(x + noise(z * 1.7) * 3) * 0.5 + noise(z + noise(x * 1.3 + 8) * 3 + 50) * 0.5;

/** Dream World: islands adrift over a sea of cloud, a door, and a whale with nowhere to be. */
export const createDream = (env: SceneEnv) => {
  const renderer = new THREE.WebGLRenderer({ canvas: env.canvas, antialias: true, powerPreference: "low-power" });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 400);
  const r = rng(12);
  const time = { value: 0 };
  const dusk = { value: 0 }, night = { value: 0 };
  const run = { value: 0 };
  const hand = { value: new THREE.Vector3(0, -99, 0) };
  const haze = { value: new THREE.Color("#ffdcbc") };
  let w = 1, h = 1;
  let mouse: { x: number; y: number } | null = null;
  const look = { x: 0, y: 0 };

  // Sky
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(200, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { time, dusk, night },
      vertexShader: `varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `${NOISE}
        uniform float time, dusk, night; varying vec3 d;
        vec3 ramp(float y, vec3 a, vec3 b, vec3 c, vec3 e){ return y < .03 ? mix(a, b, smoothstep(-.07, .03, y)) : y < .19 ? mix(b, c, smoothstep(.03, .19, y)) : mix(c, e, smoothstep(.19, .6, y)); }
        void main(){
          float y = d.y + (vnoise(d.xz * 3. + time * .01) - .5) * .05;
          vec3 day = ramp(y, vec3(1., .863, .737), vec3(.96, .9, .74), vec3(.53, .82, .74), vec3(.13, .47, .5));
          vec3 eve = ramp(y, vec3(.85, .46, .416), vec3(.8, .46, .47), vec3(.33, .35, .52), vec3(.08, .15, .28));
          vec3 late = ramp(y, vec3(.3, .33, .56), vec3(.2, .25, .5), vec3(.07, .11, .3), vec3(.015, .03, .11));
          vec3 c = mix(mix(day, eve, dusk), late, night);
          float band = smoothstep(.5, .8, vnoise(vec2(atan(d.z, d.x) * 3. + time * .012, d.y * 11.)));
          c = mix(c, mix(vec3(1., .93, .84), vec3(.42, .5, .78), night), band * .3 * smoothstep(.02, .16, d.y) * smoothstep(.62, .25, d.y));
          vec2 g = vec2(atan(d.z, d.x) * 46., asin(d.y) * 46.);
          vec2 q = fract(g) - .5; float s = hash(floor(g));
          c += step(mix(.955, .9, night), s) * smoothstep(mix(.1, .13, night), .0, length(q)) * smoothstep(mix(.2, .03, night), mix(.6, .16, night), d.y) * (.35 + dusk) * (.6 + .4 * sin(time * 1.5 + s * 90.));
          gl_FragColor = vec4(c, 1.);
        }`,
    }),
  );
  scene.add(sky);

  // Sea of cloud
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240, 150, 150).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { time, dusk, night, haze, run },
      vertexShader: `${NOISE}
        uniform float time, run; varying float v; varying vec3 p; varying float dist;
        float puff(vec2 q){ float a = 0., s = 1.; for (int i = 0; i < 4; i++){ a += (1. - abs(vnoise(q) * 2. - 1.)) * s; q = q * 2.03 + 7.; s *= .48; } return a; }
        void main(){
          vec2 q = (position.xz - vec2(0., run)) * .055 + vec2(time * .02, time * .008);
          v = puff(q) / 1.9;
          vec3 pos = position; pos.y += pow(v, 1.6) * 5.2 - 2.;
          p = (modelMatrix * vec4(pos, 1.)).xyz;
          vec4 mv = viewMatrix * vec4(p, 1.); dist = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform float dusk, night; uniform vec3 haze; varying float v; varying vec3 p; varying float dist;
        void main(){
          vec3 n = normalize(cross(dFdx(p), dFdy(p)));
          float l = clamp(dot(n, normalize(vec3(-.5, .6, -.4))) * .5 + .5, 0., 1.);
          vec3 day = mix(vec3(.38, .66, .64), vec3(1., .9, .78), smoothstep(.2, .85, v * .6 + l * .4));
          vec3 eve = mix(vec3(.12, .17, .3), vec3(.86, .46, .42), smoothstep(.25, .95, v * .6 + l * .4));
          vec3 late = mix(vec3(.05, .08, .22), vec3(.46, .54, .82), smoothstep(.25, .95, v * .6 + l * .4));
          vec3 c = mix(mix(day, eve, dusk), late, night);
          c = mix(c, haze, smoothstep(22., 105., dist));
          gl_FragColor = vec4(c, 1.);
        }`,
    }),
  );
  sea.position.y = -9;
  scene.add(sea);

  scene.fog = new THREE.Fog("#ffdcbc", 34, 130);
  const hemi = new THREE.HemisphereLight("#e8fff2", "#b58aa0", 2.1);
  const key = new THREE.DirectionalLight("#ffe2b8", 2.6);
  key.position.set(-7, 9, -3);
  const fill = new THREE.DirectionalLight("#bfe8ff", 0.9);
  fill.position.set(6, 4, 10);
  scene.add(hemi, key, fill);

  // Moon
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(9, 40, 30),
    new THREE.ShaderMaterial({
      uniforms: { dusk, night, phase: { value: 0.75 } },
      vertexShader: `varying vec3 n; varying vec3 o; void main(){ n = normalize(normalMatrix * normal); o = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `${NOISE}
        uniform float dusk, night, phase; varying vec3 n; varying vec3 o;
        void main(){
          float s = smoothstep(-.15, .35, dot(n, normalize(vec3(cos(phase) * -1., .35, sin(phase)))));
          float m = smoothstep(.4, .75, vnoise(o.xy * .33 + 4.) * .65 + vnoise(o.xy * .8 + 9.) * .35) * .7;
          vec3 lit = mix(vec3(1., .97, .86), vec3(.8, .84, .74), m);
          vec3 dark = mix(vec3(.52, .77, .68), vec3(.17, .23, .36), dusk); dark = mix(dark, vec3(.1, .14, .3), night);
          gl_FragColor = vec4(mix(dark, lit, s), 1.);
        }`,
    }),
  );
  scene.add(moon);
  const phase = (moon.material as THREE.ShaderMaterial).uniforms.phase;
  // Tonight's moon, until somebody turns it.
  let phaseTo = Math.PI * (1.5 - 2 * skyNow().phase);
  phase.value = phaseTo;

  // Islands
  const rough = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true, ...o });
  const rockMat = rough({ vertexColors: true });
  const height = (x: number, z: number, R: number, seed: number) => {
    const d = Math.hypot(x, z) / R;
    return (n2(x * 0.42 + seed, z * 0.42) - 0.35) * R * 0.17 * (1 - d * d) + (1 - d * d) * R * 0.05;
  };
  const rim = (a: number, seed: number) => 0.86 + (noise(Math.cos(a) * 1.7 + seed) + noise(Math.sin(a) * 1.7 + seed * 2 + 20)) * 0.16;
  function island(R: number, depth: number, seed: number) {
    const s = rng(seed * 100);
    const seg = Math.round(clamp(R * 12, 20, 64)), rings = Math.round(clamp(R * 3, 5, 14)), under = 9;
    const pos: number[] = [], col: number[] = [], idx: number[] = [];
    const paint = (c: THREE.Color) => col.push(c.r, c.g, c.b);
    const tops = ["#9fd18b", "#8ac685", "#b6dc97"].map((q) => new THREE.Color(q));
    const rocks = ["#c99a94", "#b27f8b", "#8d6a86", "#6b5a7d"].map((q) => new THREE.Color(q));
    pos.push(0, height(0, 0, R, seed), 0);
    paint(tops[0]);
    for (let i = 1; i <= rings + under; i++)
      for (let j = 0; j < seg; j++) {
        const a = (j / seg) * TAU;
        const e = rim(a, seed) * R;
        if (i <= rings) {
          const d = (i / rings) * e;
          const x = Math.cos(a) * d, z = Math.sin(a) * d;
          pos.push(x, height(x, z, R, seed), z);
          paint(pick(s, tops));
        } else {
          const p = Math.pow((i - rings) / under, 1.35);
          // Sampled around a circle so the last facet meets the first.
          const ca = Math.cos(a), sa = Math.sin(a);
          const jag = 0.72 + noise(ca * 4 + seed) * 0.34 + noise(sa * 4 + seed * 3 + 9) * 0.34 + (s() - 0.5) * 0.12;
          const tip = Math.pow(p, 6); // every facet meets at one point
          const d = e * Math.pow(1 - p, 0.72) * (p < 0.12 ? 1.03 : 1);
          pos.push(Math.cos(a) * d, -Math.pow(p, 0.8) * depth * lerp(jag * (0.7 + 0.3 * noise(ca * 1.6 + sa * 1.1 + seed)), 1, tip) - 0.05, Math.sin(a) * d);
          paint(p < 0.15 ? new THREE.Color("#8a9a5e") : rocks[clamp(Math.floor(p * 4 + (s() - 0.5)), 0, 3)]);
        }
      }
    for (let j = 0; j < seg; j++) idx.push(0, 1 + ((j + 1) % seg), 1 + j);
    for (let i = 0; i < rings + under - 1; i++)
      for (let j = 0; j < seg; j++) {
        const a = 1 + i * seg + j, b = 1 + i * seg + ((j + 1) % seg);
        idx.push(a, b, a + seg, b, b + seg, a + seg);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return new THREE.Mesh(g, rockMat);
  }

  const blade = new THREE.BufferGeometry();
  blade.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.36, 0.5, 0, 0.36, 0.5, 0, 0, 1, 0], 3));
  blade.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  const grassMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { time, dusk, night, hand, haze },
    vertexShader: `${NOISE}
      uniform float time; uniform vec3 hand; varying float k; varying float tone; varying float dist;
      void main(){
        k = position.y;
        vec4 root = modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.);
        vec4 p = modelMatrix * instanceMatrix * vec4(position, 1.);
        tone = hash(instanceMatrix[3].xz * 97.);
        float g = vnoise(root.xz * .45 - vec2(time * .8, time * .25));
        float hgt = p.y - root.y;
        p.x += (g * .75 - .12 + sin(time * 2.2 + tone * 20.) * .06) * hgt * k;
        vec3 away = root.xyz - hand; float d = length(away.xz) + abs(away.y) * .5;
        float push = smoothstep(1.35, 0., d);
        p.xz += normalize(away.xz + .0001) * push * hgt * 1.25 * k;
        p.y -= push * hgt * .5 * k;
        vec4 mv = viewMatrix * p; dist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float dusk, night; uniform vec3 haze; varying float k; varying float tone; varying float dist;
      void main(){
        vec3 a = mix(vec3(.1, .36, .27), vec3(.15, .42, .28), tone);
        vec3 b = mix(vec3(.5, .8, .42), vec3(.82, .93, .55), tone);
        vec3 c = mix(a, b, k);
        c = mix(c, c * vec3(.6, .66, .74) + vec3(.2, .06, .05) * k * (1. - night), dusk); c = mix(c, c * vec3(.5, .66, 1.) + vec3(.02, .04, .1), night);
        gl_FragColor = vec4(mix(c, haze, smoothstep(34., 130., dist)), 1.);
      }`,
  });
  function lawn(R: number, seed: number, count: number, tall: number) {
    const m = new THREE.InstancedMesh(blade, grassMat, count);
    const o = new THREE.Object3D();
    const s = rng(seed + 900);
    for (let i = 0; i < count; i++) {
      const a = s() * TAU;
      const d = Math.sqrt(s()) * R * rim(a, seed) * 0.985;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      o.position.set(x, height(x, z, R, seed) - 0.02, z);
      o.rotation.y = (s() - 0.5) * 1.8;
      const q = tall * between(s, 0.55, 1.25) * (0.75 + noise(x * 1.1 + z) * 0.5);
      o.scale.set(0.052 * (tall / 0.42), q, 1);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.frustumCulled = false;
    return m;
  }

  const barkMat = rough({ color: "#7d5a63" });
  const petals = ["#ffd9cf", "#f9b8b4", "#fff0df"].map((color) => rough({ color, emissive: color, emissiveIntensity: 0.12 }));
  const crowns: { m: THREE.Object3D; k: number; base: THREE.Vector3 }[] = [];
  function tree(size: number, seed: number) {
    const s = rng(seed);
    const g = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3([[0, -0.1, 0], [0.12, 0.7, 0.05], [-0.05, 1.4, 0], [0.2, 2.1, 0.05]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const trunk = new THREE.TubeGeometry(curve, 8, 0.13, 6);
    const p = trunk.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), f = lerp(1.7, 0.7, clamp(y / 2.1));
      const c = curve.getPoint(clamp((y + 0.1) / 2.2));
      p.setXYZ(i, c.x + (p.getX(i) - c.x) * f, y, c.z + (p.getZ(i) - c.z) * f);
    }
    trunk.computeVertexNormals();
    g.add(new THREE.Mesh(trunk, barkMat));
    for (const [x, y, z, q] of [[0.15, 2.5, 0, 0.95], [-0.75, 2.15, 0.2, 0.66], [0.95, 2.2, -0.1, 0.7], [0.2, 2.25, 0.75, 0.62], [0.1, 3.15, -0.1, 0.62]]) {
      const geo = new THREE.IcosahedronGeometry(q, 2);
      const v = geo.attributes.position;
      for (let i = 0; i < v.count; i++) {
        const f = 0.86 + n2(v.getX(i) * 3 + q * 9, v.getY(i) * 3 + v.getZ(i) * 2) * 0.34;
        v.setXYZ(i, v.getX(i) * f, v.getY(i) * f * 0.86, v.getZ(i) * f);
      }
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, pick(s, petals));
      m.position.set(x, y, z);
      crowns.push({ m, k: s() * 9, base: m.position.clone() });
      g.add(m);
    }
    g.scale.setScalar(size);
    return g;
  }

  const R = 5.2;
  const home = new THREE.Group();
  home.add(island(R, 6.2, 3), lawn(R, 3, 9500, 0.42));
  const place = (o: THREE.Object3D, x: number, z: number, sink = 0) => {
    o.position.set(x, height(x, z, R, 3) - sink, z);
    home.add(o);
    return o;
  };
  const bigTree = tree(1.35, 5);
  place(bigTree, -2.2, -1.1);
  scene.add(home);

  // The door
  const door = new THREE.Group();
  const paintMat = rough({ color: "#e8674f", flatShading: false });
  const frameMat = rough({ color: "#fff3dc", flatShading: false });
  const part = (m: THREE.Material, x: number, y: number, bw: number, bh: number, bd: number, parent: THREE.Object3D = door) => {
    const q = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), m);
    q.position.set(x, y, 0);
    parent.add(q);
    return q;
  };
  part(frameMat, -0.62, 1.12, 0.14, 2.3, 0.2);
  part(frameMat, 0.62, 1.12, 0.14, 2.3, 0.2);
  part(frameMat, 0, 2.32, 1.5, 0.16, 0.26);
  part(frameMat, 0, 0.02, 1.5, 0.12, 0.5);
  const beyond = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 2.2), new THREE.MeshBasicMaterial({ color: "#fff2b8", fog: false }));
  beyond.position.set(0, 1.15, -0.02);
  door.add(beyond);
  const hinge = new THREE.Group();
  hinge.position.set(-0.55, 0, 0.06);
  part(paintMat, 0.55, 1.15, 1.1, 2.18, 0.08, hinge);
  const panel = rough({ color: "#c94f3d", flatShading: false });
  for (const [x, y, q] of [[0.32, 1.72, 0.7], [0.78, 1.72, 0.7], [0.32, 0.66, 0.82], [0.78, 0.66, 0.82]]) part(panel, x, y, 0.32, q, 0.11, hinge);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), rough({ color: "#ffd75e", flatShading: false }));
  knob.position.set(0.98, 1.12, 0.09);
  hinge.add(knob);
  door.add(hinge);
  const beam = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { open: { value: 0 } },
      vertexShader: `varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform float open; varying vec2 q; void main(){ float d = length((q - .5) * 2.); gl_FragColor = vec4(1., .85, .5, pow(max(0., 1. - d), 2.2) * (.12 + open * .55)); }`,
    }),
  );
  beam.scale.set(5.5, 5.5, 1);
  beam.position.set(0, 1.2, 0.3);
  door.add(beam);
  place(door, 1.25, 0.7).rotation.y = -0.22;
  let open = 0.16, openTo = 0.16, openFor = 0;

  // Waterfall spilling off the front edge
  const fallMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time, dusk, night },
    vertexShader: `varying vec2 q; uniform float time; void main(){ q = uv; vec3 p = position; p.x += sin(uv.y * 5. + time) * .07 * (1. - uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `${NOISE} uniform float time, dusk, night; varying vec2 q;
      void main(){
        float s = vnoise(vec2(q.x * 9., q.y * 5. + time * 1.7)) * .6 + vnoise(vec2(q.x * 22., q.y * 9. + time * 2.6)) * .4;
        float e = smoothstep(0., .22, q.x) * smoothstep(1., .78, q.x);
        vec3 c = mix(mix(vec3(.45, .82, .8), vec3(.4, .45, .7), dusk), vec3(1.), smoothstep(.35, .75, s)); c *= mix(vec3(1.), vec3(.5, .6, .92), night);
        gl_FragColor = vec4(c, e * smoothstep(0., .75, q.y) * (.45 + s * .55));
      }`,
  });
  const spill = 1.92;
  const edge = rim(spill, 3) * R;
  const falls = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 7, 6, 20), fallMat);
  falls.position.set(Math.cos(spill) * (edge + 0.06), -3.42, Math.sin(spill) * (edge + 0.06));
  falls.rotation.y = Math.PI / 2 - spill;
  home.add(falls);

  // Smaller islands adrift
  const drift: { o: THREE.Group; y: number; k: number; R: number }[] = [];
  const isle = (x: number, y: number, z: number, q: number, seed: number, withTree: number) => {
    const o = new THREE.Group();
    o.add(island(q, q * 1.45, seed), lawn(q, seed, Math.round(q * q * 340), 0.36));
    if (withTree) {
      const t = tree(withTree, seed + 40);
      t.position.y = height(0, 0, q, seed) - 0.05;
      o.add(t);
    }
    o.position.set(x, y, z);
    scene.add(o);
    drift.push({ o, y, k: seed * 2.1, R: q });
    return o;
  };
  isle(8.6, 2.3, -3.5, 2, 5, 0.85);
  isle(-9.2, 3.6, -7, 1.9, 7, 0);
  isle(-13.5, -1.8, -13, 3.2, 9, 1.1);
  isle(15, 6.4, -17, 3, 11, 1.2);
  isle(3.2, 8.2, -20, 1.7, 13, 0.7);
  isle(-5.4, -2.9, 4.6, 1.15, 15, 0);
  // Stepping stones
  const stones: { m: THREE.Mesh; y: number }[] = [];
  for (let i = 0; i < 4; i++) {
    const p = (i + 0.5) / 4;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.42 - i * 0.03, 0.2, 0.3, 7), rough({ color: ["#a9cf90", "#c3a7a0"][i % 2] }));
    m.position.set(lerp(4.9, 7.1, p), lerp(0.1, 2, p), lerp(-1, -2.9, p));
    scene.add(m);
    stones.push({ m, y: m.position.y });
  }

  // Lanterns
  const halo = (() => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 64;
    const c = cv.getContext("2d")!;
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,240,190,1)");
    g.addColorStop(0.3, "rgba(255,214,130,.45)");
    g.addColorStop(1, "rgba(255,200,110,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(cv);
  })();
  const bulb = new THREE.SphereGeometry(0.13, 14, 10);
  const bulbMat = new THREE.MeshBasicMaterial({ color: "#fff0c2" });
  const lanterns = Array.from({ length: 11 }, (_, i) => {
    const o = new THREE.Group();
    o.add(new THREE.Mesh(bulb, bulbMat));
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.7 }));
    sp.scale.setScalar(1.3);
    o.add(sp);
    const a = i * 2.4, d = 2.6 + (i % 5) * 1.05;
    const base = new THREE.Vector3(Math.cos(a) * d, 2 + (i % 4) * 0.85, Math.sin(a) * d * 0.7 + 0.6);
    o.position.copy(base);
    scene.add(o);
    return { o, sp, base, k: i * 1.7, lit: 0 };
  });

  // Whale
  const whale = new THREE.Group();
  const bend = { value: 0 };
  const body = new THREE.SphereGeometry(1, 40, 26);
  {
    const p = body.attributes.position;
    const col: number[] = [];
    const back = new THREE.Color("#4f8f93"), belly = new THREE.Color("#fdeedd");
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const taper = x > 0 ? 1 - x * x * 0.12 : Math.pow(1 + x * 0.93, 0.62);
      const c = back.clone().lerp(belly, clamp((-y - 0.12 + x * 0.12) * 5));
      col.push(c.r, c.g, c.b);
      p.setXYZ(i, x * 2.9, y * 0.98 * taper + (x < 0 ? x * x * 0.42 : 0), z * 1.02 * taper);
    }
    body.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    body.computeVertexNormals();
  }
  const whaleMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  whaleMat.onBeforeCompile = (s) => {
    s.uniforms.bend = bend;
    s.vertexShader = `uniform float bend;\n${s.vertexShader}`.replace("#include <begin_vertex>", `vec3 transformed = position; float tq = max(0., .6 - position.x); transformed.y += sin(bend + position.x * .7) * tq * tq * .045;`);
  };
  whale.add(new THREE.Mesh(body, whaleMat));
  const skin = new THREE.MeshStandardMaterial({ color: "#457f86", roughness: 0.9, side: THREE.DoubleSide });
  const fluke = new THREE.Group();
  const lobe = new THREE.Shape();
  lobe.moveTo(0.25, 0);
  lobe.bezierCurveTo(0.1, 0.5, -0.3, 1.1, -0.85, 1.35);
  lobe.bezierCurveTo(-0.75, 0.8, -0.65, 0.35, -0.42, 0);
  for (const side of [1, -1]) {
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(lobe, { depth: 0.07, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2, curveSegments: 8 }), skin);
    m.rotation.x = side * (Math.PI / 2);
    fluke.add(m);
  }
  whale.add(fluke);
  const fins = [1, -1].map((side) => {
    const f = new THREE.Shape();
    f.moveTo(0.35, 0);
    f.bezierCurveTo(0.2, 0.7, -0.3, 1.25, -0.8, 1.4);
    f.bezierCurveTo(-0.75, 0.9, -0.55, 0.4, -0.3, 0);
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: 0.06, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 8 }), skin);
    m.position.set(0.95, -0.42, side * 0.8);
    whale.add(m);
    return { m, side };
  });
  for (const side of [1, -1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshBasicMaterial({ color: "#16302f" }));
    eye.position.set(2.02, -0.08, side * 0.72);
    whale.add(eye);
  }
  scene.add(whale);
  let dive = 0;
  let route = 0.6;
  let shake = 0;

  // Petals on the wind
  const N = 110;
  const seeds = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) seeds.set([r() * 24 - 12, r() * 9 - 2, r() * 14 - 7], i * 3);
  const petalGeo = new THREE.BufferGeometry();
  petalGeo.setAttribute("position", new THREE.BufferAttribute(seeds, 3));
  const px = { value: 1 };
  const petalPts = new THREE.Points(petalGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time, px },
    vertexShader: `uniform float time, px; varying float k; varying float a;
      void main(){ vec3 p = position; k = fract(p.x * 7.3);
        p.x = mod(p.x + 12. + time * (.35 + k * .4), 24.) - 12.; p.y = mod(p.y + 2. - time * (.1 + k * .12), 9.) - 2.; p.z += sin(time * .6 + k * 20.) * .6; p.y += sin(time + k * 30.) * .25;
        a = smoothstep(12., 9., abs(p.x)) * smoothstep(-2., -.8, p.y);
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_PointSize = px * (52. + k * 40.) / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float time; varying float k; varying float a;
      void main(){ vec2 q = gl_PointCoord - .5; float t = time * (1. + k) + k * 20.; q = mat2(cos(t), -sin(t), sin(t), cos(t)) * q; q.y *= 1.8 + sin(t * 1.3) * .8;
        if (length(q) > .42) discard; gl_FragColor = vec4(mix(vec3(1., .72, .68), vec3(1., .92, .84), k), a * .95);
      }`,
  }));
  scene.add(petalPts);

  const v = new THREE.Vector3();
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.45);
  const screen = (o: THREE.Object3D, dy: number, rad: number) => {
    o.getWorldPosition(v);
    v.y += dy;
    const d = v.distanceTo(camera.position);
    v.project(camera);
    return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, r: (rad / d / Math.tan((camera.fov * Math.PI) / 360)) * h * 0.5, front: v.z < 1 };
  };
  const dayHaze = new THREE.Color("#ffdcbc"), eveHaze = new THREE.Color("#d9756a"), nightHaze = new THREE.Color("#4a5689");

  function setLight(s: Pick<Sky, "dusk" | "night">) {
    dusk.value = s.dusk;
    night.value = s.night;
    const three = (a: number, b: number, d: number) => lerp(lerp(a, b, s.dusk), d, s.night);
    (scene.fog as THREE.Fog).color.copy(dayHaze).lerp(eveHaze, s.dusk).lerp(nightHaze, s.night);
    haze.value.copy((scene.fog as THREE.Fog).color).convertLinearToSRGB();
    hemi.intensity = three(2.1, 1.05, 0.75);
    hemi.color.set("#e8fff2").lerp(v2.set("#8fa8ff"), s.night);
    hemi.groundColor.set("#b58aa0").lerp(v2.set("#3a3f78"), s.night);
    key.intensity = three(2.6, 1.9, 1.25);
    key.color.set("#ffe2b8").lerp(v2.set("#ff8a5c"), s.dusk).lerp(v2.set("#b9ccff"), s.night);
    fill.intensity = three(0.9, 0.9, 0.45);
  }
  function swim(t: number, beat: number) {
    bend.value = beat;
    const tail = -2.75, tq = 0.6 - tail;
    fluke.position.set(tail, 0.38 + Math.sin(bend.value + tail * 0.7) * tq * tq * 0.045, 0);
    fluke.rotation.z = Math.cos(bend.value + tail * 0.7) * -0.32;
    for (const f of fins) f.m.rotation.set(f.side * (Math.PI / 2 + 0.55 + Math.sin(t * 1.1) * 0.22), 0, 0);
  }
  /** Parts the whale-riding game borrows. */
  const kit = {
    scene, camera, renderer, whale, moon, sky, sea, time, run, setLight, swim, island, lawn, tree, bulb, bulbMat, halo, height,
    /** Everything that belongs to the resting view. */
    idle: [home, ...drift.map((d) => d.o), ...stones.map((s) => s.m), ...lanterns.map((l) => l.o)] as THREE.Object3D[],
  };

  const world: Scene & { kit: typeof kit } = {
    kit,
    resize(nw, nh, dpr) {
      w = nw; h = nh;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      px.value = dpr * clamp(h / 850, 0.6, 1.4);
      camera.aspect = w / h;
      camera.fov = w / h > 1 ? 36 : 44;
      camera.updateProjectionMatrix();
    },
    frame(t, dt, now) {
      time.value = t;
      setLight(now);
      const light = Math.min(1, now.dusk * 0.7 + now.night * 0.5);

      const tall = w / h < 1;
      look.x += ((mouse ? mouse.x / w - 0.5 : 0) - look.x) * Math.min(1, dt * 1.8);
      look.y += ((mouse ? mouse.y / h - 0.5 : 0) - look.y) * Math.min(1, dt * 1.8);
      const a = Math.sin(t * 0.05) * 0.2 + look.x * 0.28 + 0.06;
      const dist = tall ? clamp(17.5 / (w / h) ** 0.72, 20, 36) : clamp(27 / (w / h) ** 0.35, 19, 26);
      camera.position.set(Math.sin(a) * dist, 4.6 + look.y * 1.6 + Math.sin(t * 0.11) * 0.25, Math.cos(a) * dist);
      camera.lookAt(0, tall ? 1.6 : 1.05, 0);
      sky.position.copy(camera.position);
      moon.position.set(tall ? -4 : -10.5, tall ? 25 : 13.4, -62);
      moon.scale.setScalar(tall ? 0.7 : 0.62);

      home.position.y = Math.sin(t * 0.35) * 0.16;
      home.rotation.z = Math.sin(t * 0.21) * 0.008;
      for (const d of drift) {
        d.o.position.y = d.y + Math.sin(t * 0.4 + d.k) * 0.32;
        d.o.rotation.y = Math.sin(t * 0.06 + d.k) * 0.5;
      }
      stones.forEach((s, i) => { s.m.position.y = s.y + Math.sin(t * 0.7 + i) * 0.12; s.m.rotation.y = t * 0.1 + i; });
      shake = Math.max(0, shake - dt);
      for (const c of crowns) {
        c.m.position.x = c.base.x + Math.sin(t * 0.9 + c.k) * 0.04 + Math.sin(t * 22) * shake * 0.05;
        c.m.position.y = c.base.y + Math.sin(t * 0.7 + c.k * 2) * 0.025;
      }
      openFor = Math.max(0, openFor - dt);
      openTo = openFor > 0 ? 1.75 : 0.16 + Math.sin(t * 0.5) * 0.05;
      open += (openTo - open) * Math.min(1, dt * 2.6);
      hinge.rotation.y = -open;
      (beam.material as THREE.ShaderMaterial).uniforms.open.value = clamp(open / 1.75) * 0.8 + light * 0.2;

      for (const l of lanterns) {
        l.lit = Math.max(0, l.lit - dt * 0.35);
        l.o.position.set(l.base.x + Math.sin(t * 0.3 + l.k) * 0.4, l.base.y + Math.sin(t * 0.55 + l.k * 2) * 0.28 + l.lit * l.lit * 0.9, l.base.z);
        l.sp.material.opacity = 0.35 + light * 0.45 + l.lit * 0.6;
        l.sp.scale.setScalar(1.1 + light * 0.5 + l.lit * 1.9 + Math.sin(t * 1.6 + l.k) * 0.08);
      }

      // The whale circles behind everything, in no hurry.
      dive = Math.max(0, dive - dt / 5);
      route += dt * (0.028 + dive * 0.05);
      const wx = tall ? 7.5 : 15;
      const at = (q: number, o: THREE.Vector3) => o.set(Math.sin(q) * wx, (tall ? 9.4 : 5.6) + Math.sin(q * 2.3) * 1.1, -12.5 + Math.cos(q) * 5);
      at(route, whale.position);
      at(route + 0.03, v);
      v.sub(whale.position);
      whale.rotation.set(0, Math.atan2(-v.z, v.x), Math.atan2(v.y, Math.hypot(v.x, v.z)) * 0.8 + Math.sin(t * 0.8) * 0.03, "YZX");
      whale.rotateX(0.38); // banked, so you can see the flukes
      if (dive > 0) whale.rotateX(smoothTurn(1 - dive) * TAU);
      swim(t, t * (1.5 + dive * 2.5));

      phase.value += (phaseTo - phase.value) * Math.min(1, dt * 1.4);

      if (mouse) {
        ray.setFromCamera(v3.set((mouse.x / w) * 2 - 1, 1 - (mouse.y / h) * 2), camera);
        if (ray.ray.intersectPlane(plane, v)) hand.value.lerp(v, dt > 0 ? Math.min(1, dt * 12) : 1);
      } else hand.value.y = -99;
      renderer.render(scene, camera);
    },
    pointer(p) {
      if (p && !mouse) hand.value.y = 0;
      mouse = p;
    },
    spots(): Spot[] {
      const spot = (id: string, label: string, o: THREE.Object3D, dy: number, rad: number, min = 24): Spot => {
        const s = screen(o, dy, rad);
        return { id, label, x: s.x, y: s.y, r: Math.max(min, s.r) };
      };
      return [
        spot("door", "Open the door", door, 1.15, 1),
        spot("tree", "Shake the blossom tree", bigTree, 3.3, 1.6),
        spot("whale", "Call the whale", whale, 0, 2.2),
        spot("moon", "Turn the moon", moon, 0, 8.5),
        ...lanterns.map((l, i) => spot(`lantern-${i}`, "Light a lantern", l.o, 0, 0.35, 20)),
      ].filter((s) => s.x > -20 && s.x < w + 20 && s.y > -20 && s.y < h + 20);
    },
    poke(id, x, y) {
      const [kind, n] = id.split("-");
      if (kind === "door") { openFor = 5; env.sound("knock"); }
      if (kind === "tree") { shake = 1.2; env.sound("rustle"); }
      if (kind === "whale") { dive = 1; env.sound("whale"); }
      if (kind === "moon") { phaseTo += 1.1; env.sound("chime"); }
      if (kind === "lantern") { lanterns[+n].lit = 1; env.sound("chime"); }
      env.discover(kind, x, y);
    },
    tap() { env.sound("rustle"); },
    dispose() {
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        for (const q of [m.material].flat()) q?.dispose();
      });
      halo.dispose();
      renderer.dispose();
    },
  };
  return world;
};
export type DreamKit = ReturnType<typeof createDream>["kit"];
const v2 = new THREE.Color();
const v3 = new THREE.Vector2();
/** Ease for the barrel roll. */
const smoothTurn = (p: number) => p * p * (3 - 2 * p);
