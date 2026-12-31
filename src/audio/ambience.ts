import type { WorldId } from "@/content/worlds";
import { skyNow } from "@/scenes/sky";
import type { SoundName } from "@/scenes/types";

/**
 * All sound is synthesised live, so it never loops audibly and there is nothing
 * to download. Nothing is created until the first user gesture asks for it.
 */
type Mix = Partial<Record<"wind" | "leaves" | "stream" | "birds" | "crickets" | "chip" | "musicbox" | "pad", number>>;
const MIXES: Record<WorldId, Mix> = {
  countryside: { wind: 0.5, leaves: 0.5, stream: 0.4, birds: 0.8 },
  pixel: { wind: 0.2, stream: 0.3, crickets: 0.5, birds: 0.25, chip: 0.5 },
  storybook: { wind: 0.25, leaves: 0.4, birds: 0.5, musicbox: 0.6 },
  dream: { wind: 0.6, pad: 0.8, musicbox: 0.16 },
};
/** After dark the birds hand over to the crickets. */
const mixFor = (world: WorldId): Mix => {
  const { birds, ...mix } = MIXES[world];
  return birds && skyNow().night > 0.5 ? { ...mix, crickets: Math.max(mix.crickets ?? 0, birds) } : MIXES[world];
};
const PENTA = [0, 2, 4, 7, 9];
const rand = (a: number, b: number) => a + Math.random() * (b - a);

class Ambience {
  private ctx?: AudioContext;
  private master!: GainNode;
  private echo!: GainNode;
  private white!: AudioBuffer;
  private brown!: AudioBuffer;
  private bed?: { out: GainNode; stop: () => void };
  private world?: WorldId;
  private on = false;
  private volume = 0.6;

  /** Must first be called from a user gesture. */
  play(world: WorldId, volume: number) {
    this.volume = volume;
    this.on = true;
    const fresh = !this.ctx;
    if (fresh) this.boot();
    const ctx = this.ctx!;
    void ctx.resume();
    this.fadeMaster(volume, 1.2);
    if (this.world !== world || !this.bed) {
      this.bed?.stop();
      this.world = world;
      this.bed = this.build(mixFor(world));
    }
  }

  setVolume(v: number) {
    this.volume = v;
    if (this.on && this.ctx) this.fadeMaster(v, 0.1);
  }

  stop() {
    this.on = false;
    if (!this.ctx) return;
    this.fadeMaster(0, 0.5);
    const bed = this.bed;
    this.bed = undefined;
    this.world = undefined;
    setTimeout(() => {
      bed?.stop();
      if (!this.on) void this.ctx?.suspend();
    }, 700);
  }

  private fadeMaster(v: number, secs: number) {
    const now = this.ctx!.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(v * v, now, secs / 3);
  }

  private boot() {
    const ctx = (this.ctx = new AudioContext());
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(ctx.destination);
    this.echo = ctx.createGain();
    this.echo.gain.value = 0.4;
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.38;
    const fb = ctx.createGain();
    fb.gain.value = 0.42;
    const soft = ctx.createBiquadFilter();
    soft.type = "lowpass";
    soft.frequency.value = 1900;
    this.echo.connect(delay).connect(soft).connect(fb).connect(delay);
    soft.connect(this.master);

    const make = (brown: boolean) => {
      const n = ctx.sampleRate * 7;
      const lap = ctx.sampleRate;
      const raw = new Float32Array(n + lap);
      let acc = 0;
      for (let i = 0; i < raw.length; i++) {
        const x = Math.random() * 2 - 1;
        acc = (acc + 0.02 * x) / 1.02;
        raw[i] = brown ? acc * 3.5 : x * 0.5;
      }
      const buf = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = buf.getChannelData(0);
      // Crossfade the tail into the head so the loop point can't be heard.
      for (let i = 0; i < n; i++) {
        const k = i / lap;
        d[i] = k < 1 ? raw[i] * Math.sqrt(k) + raw[n + i] * Math.sqrt(1 - k) : raw[i];
      }
      return buf;
    };
    this.white = make(false);
    this.brown = make(true);
  }

  private build(mix: Mix) {
    const ctx = this.ctx!;
    const out = ctx.createGain();
    out.gain.value = 0;
    out.gain.setTargetAtTime(1, ctx.currentTime, 0.8);
    out.connect(this.master);
    const sources: AudioScheduledSourceNode[] = [];
    const timers = new Set<ReturnType<typeof setTimeout>>();
    let live = true;
    const every = (min: number, max: number, fn: () => void, first = rand(0.4, max)) => {
      const go = (s: number) => {
        const id = setTimeout(() => {
          timers.delete(id);
          if (!live) return;
          fn();
          go(rand(min, max));
        }, s * 1000);
        timers.add(id);
      };
      go(first);
    };
    const noise = (buf: AudioBuffer, type: BiquadFilterType, freq: number, q: number, level: number) => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = level;
      src.connect(f).connect(g).connect(out);
      src.start(0, Math.random() * 6);
      sources.push(src);
      return { f, g };
    };

    if (mix.wind) {
      const m = mix.wind;
      const { f, g } = noise(this.brown, "lowpass", 420, 0.6, 0.5 * m);
      every(2.5, 6, () => {
        const v = Math.random();
        f.frequency.setTargetAtTime(260 + v * 620, ctx.currentTime, 1.6);
        g.gain.setTargetAtTime((0.25 + v * 0.6) * m, ctx.currentTime, 1.6);
      });
    }
    if (mix.leaves) {
      const m = mix.leaves;
      const { g } = noise(this.white, "highpass", 3600, 0.4, 0.02 * m);
      every(1.5, 4.5, () => g.gain.setTargetAtTime(rand(0.004, 0.06) * m, ctx.currentTime, 0.9));
    }
    if (mix.stream) {
      const m = mix.stream;
      noise(this.white, "bandpass", 760, 0.7, 0.09 * m);
      noise(this.white, "bandpass", 1900, 1.1, 0.035 * m);
      every(0.09, 0.42, () => {
        const f = rand(420, 1100);
        this.tone(out, "sine", f, f * rand(1.2, 1.7), rand(0.03, 0.09), 0.035 * m, rand(-0.4, 0.4));
      });
    }
    if (mix.birds) every(2.2, 8, () => this.birdsong(out, 0.07 * mix.birds!));
    if (mix.crickets) {
      const pan = rand(-0.6, 0.6);
      every(1.1, 2.6, () => {
        for (let i = 0; i < 4; i++) this.tone(out, "sine", 4300, 4250, 0.035, 0.018 * mix.crickets!, pan, i * 0.06);
      });
    }
    if (mix.chip) {
      let deg = 5;
      every(0.7, 2.4, () => {
        deg = Math.max(0, Math.min(12, deg + Math.round(rand(-2.4, 2.4))));
        const f = 261.6 * 2 ** ((PENTA[deg % 5] + 12 * Math.floor(deg / 5)) / 12);
        this.tone(out, "triangle", f, f, 0.5, 0.05 * mix.chip!, rand(-0.3, 0.3), 0, true);
      });
    }
    if (mix.musicbox) {
      let deg = 7;
      every(1.2, 4.2, () => {
        const n = Math.random() < 0.35 ? 3 : 1;
        for (let i = 0; i < n; i++) {
          deg = Math.max(2, Math.min(13, deg + Math.round(rand(-2.6, 2.6))));
          const f = 293.7 * 2 ** ((PENTA[deg % 5] + 12 * Math.floor(deg / 5)) / 12);
          this.tone(out, "sine", f, f, 1.7, 0.06 * mix.musicbox!, rand(-0.3, 0.3), i * 0.32, true);
          this.tone(out, "sine", f * 3.01, f * 3.01, 0.4, 0.014 * mix.musicbox!, 0, i * 0.32);
        }
      });
    }
    if (mix.pad) {
      const chords = [[98, 146.8, 220, 277.2], [82.4, 164.8, 207.7, 311.1], [110, 164.8, 246.9, 277.2], [73.4, 146.8, 220, 329.6]];
      let n = 0;
      every(11, 13, () => {
        const chord = chords[n++ % chords.length];
        chord.forEach((f, i) => {
          const o = ctx.createOscillator();
          o.type = i === 0 ? "sine" : "triangle";
          o.frequency.value = f;
          o.detune.value = rand(-6, 6);
          const lp = ctx.createBiquadFilter();
          lp.type = "lowpass";
          lp.frequency.value = 620;
          const g = ctx.createGain();
          const t = ctx.currentTime;
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.055 * mix.pad!, t + 5);
          g.gain.linearRampToValueAtTime(0, t + 17);
          o.connect(lp).connect(g).connect(out);
          o.start(t);
          o.stop(t + 17.2);
        });
      }, 0.1);
    }
    return {
      out,
      stop: () => {
        live = false;
        timers.forEach(clearTimeout);
        out.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
        setTimeout(() => {
          sources.forEach((s) => s.stop());
          out.disconnect();
        }, 2200);
      },
    };
  }

  private tone(out: AudioNode, type: OscillatorType, from: number, to: number, len: number, level: number, pan = 0, delay = 0, echo = false) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay + 0.01;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + len);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + Math.min(0.012, len * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    o.connect(g).connect(p).connect(out);
    if (echo) p.connect(this.echo);
    o.start(t);
    o.stop(t + len + 0.05);
  }

  private birdsong(out: AudioNode, level: number) {
    const pan = rand(-0.9, 0.9);
    const f = rand(2300, 4400);
    const kind = Math.random();
    const l = level * rand(0.3, 1);
    if (kind < 0.4) for (let i = 0; i < 3 + Math.random() * 3; i++) this.tone(out, "sine", f * rand(0.95, 1.05), f * 1.35, 0.09, l, pan, i * 0.15, true);
    else if (kind < 0.7) for (let i = 0; i < 9; i++) this.tone(out, "sine", f * (i % 2 ? 1.14 : 1), f * (i % 2 ? 1.05 : 0.95), 0.05, l * 0.7, pan, i * 0.055, true);
    else {
      this.tone(out, "sine", f * 0.7, f * 0.95, 0.24, l, pan, 0, true);
      this.tone(out, "sine", f * 0.95, f * 0.62, 0.34, l, pan, 0.3, true);
    }
  }

  private hush(freq: number, type: BiquadFilterType, attack: number, len: number, level: number) {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const s = ctx.createBufferSource();
    s.buffer = this.white;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + attack);
    g.gain.linearRampToValueAtTime(0, t + len);
    s.connect(f).connect(g).connect(this.master);
    s.start(t, Math.random() * 5);
    s.stop(t + len);
  }

  /** Short sounds from things you touch. Silent unless sound is on. */
  effect(name: SoundName | "end") {
    if (!this.on || !this.ctx) return;
    const m = this.master;
    switch (name) {
      case "plop":
        this.tone(m, "sine", 260, 900, 0.12, 0.2);
        this.tone(m, "sine", 480, 1300, 0.08, 0.1, 0.1, 0.1);
        break;
      case "croak":
        for (let i = 0; i < 7; i++) this.tone(m, "sawtooth", 170 + i * 6, 120, 0.028, 0.06, 0, i * 0.032);
        break;
      case "rustle":
        this.hush(3200, "highpass", 0.06, 0.45, 0.07);
        break;
      case "chirp":
        this.birdsong(m, 0.12);
        break;
      case "chime":
        this.tone(m, "sine", 784 * 2 ** (PENTA[Math.floor(Math.random() * 5)] / 12), 784, 1.1, 0.06, 0, 0, true);
        break;
      case "blip":
        this.tone(m, "square", 520, 780, 0.07, 0.03);
        this.tone(m, "square", 780, 1040, 0.09, 0.03, 0, 0.08);
        break;
      case "purr":
        for (let i = 0; i < 30; i++) this.tone(m, "triangle", 62, 50, 0.03, 0.22 * Math.sin((i / 30) * Math.PI), 0, i * 0.042);
        break;
      case "knock":
        for (let i = 0; i < 2; i++) this.tone(m, "triangle", 210, 90, 0.09, 0.35, 0, i * 0.17);
        break;
      case "whale":
        this.tone(m, "sine", 150, 290, 1.7, 0.16, -0.2, 0, true);
        this.tone(m, "sine", 270, 120, 2.2, 0.14, 0.2, 1.3, true);
        break;
      case "boing":
        this.tone(m, "sine", 160, 620, 0.28, 0.25);
        this.tone(m, "triangle", 240, 820, 0.2, 0.08, 0, 0.05);
        break;
      case "thud":
        this.tone(m, "sine", 150, 45, 0.22, 0.45);
        this.hush(500, "lowpass", 0.005, 0.14, 0.25);
        break;
      case "punch":
        this.tone(m, "sine", 210, 70, 0.1, 0.42);
        this.hush(1900, "bandpass", 0.002, 0.07, 0.34);
        break;
      case "smash":
        this.tone(m, "sine", 130, 32, 0.38, 0.6);
        this.tone(m, "square", 190, 48, 0.12, 0.07);
        this.hush(900, "lowpass", 0.002, 0.26, 0.5);
        break;
      case "bell":
        for (const i of [0, 1]) for (const f of [880, 1318, 2217]) this.tone(m, "sine", f, f, 0.7, 0.09, 0, i * 0.16);
        break;
      case "rumble":
        for (let i = 0; i < 16; i++) this.tone(m, "sine", 95 + (i % 3) * 14, 42, 0.12, 0.2, 0, i * 0.11);
        break;
      case "whoosh":
        this.hush(1300, "bandpass", 0.05, 0.38, 0.22);
        this.tone(m, "sine", 240, 700, 0.3, 0.05);
        break;
      case "coin":
        this.tone(m, "square", 988, 988, 0.08, 0.035);
        this.tone(m, "square", 1319, 1319, 0.3, 0.035, 0, 0.08);
        break;
      case "zap":
        this.tone(m, "square", 900, 110, 0.13, 0.06);
        break;
      case "fail":
        [392, 330, 262, 175].forEach((f, i) => this.tone(m, "triangle", f, f * 0.94, 0.2, 0.14, 0, i * 0.13));
        break;
      case "rain":
        this.hush(1500, "highpass", 1.2, 8, 0.12);
        break;
      case "end":
        [0, 4, 7, 12].forEach((s, i) => {
          const f = 392 * 2 ** (s / 12);
          this.tone(m, "sine", f, f, 2.8, 0.12, 0, i * 0.34, true);
        });
    }
  }
}

export const ambience = new Ambience();
