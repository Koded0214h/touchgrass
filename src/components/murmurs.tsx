"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useSyncExternalStore } from "react";
import { AMBIENT, CHATTINESS, DISCOVERIES, LOCAL, PACE } from "@/content/messages";
import type { WorldId } from "@/content/worlds";
import { useStill } from "@/lib/store";

interface Line {
  id: number;
  text: string;
  /** Where to say it. Lines without a place drift in at the top. */
  at?: { x: number; y: number };
}

/** One line at a time, from whatever last had something to say. */
class Murmur {
  private line: Line | null = null;
  private subs = new Set<() => void>();
  private timer?: ReturnType<typeof setTimeout>;
  private turn = new Map<string, number>();
  private n = 0;

  subscribe = (f: () => void) => {
    this.subs.add(f);
    return () => void this.subs.delete(f);
  };
  get = () => this.line;

  private say(text: string, at: Line["at"], ms: number) {
    this.line = { id: ++this.n, text, at };
    this.emit();
    clearTimeout(this.timer);
    this.timer = setTimeout(this.hush, ms);
  }
  hush = () => {
    if (!this.line) return;
    this.line = null;
    this.emit();
  };
  private emit() {
    this.subs.forEach((f) => f());
  }
  /** Work through a list in order from a random start, so nothing repeats until it has to. */
  private next(key: string, list: string[]) {
    const i = this.turn.get(key) ?? Math.floor(Math.random() * list.length);
    this.turn.set(key, i + 1);
    return list[i % list.length];
  }

  discover(kind: string, x: number, y: number) {
    const lines = DISCOVERIES[kind];
    if (!lines || Math.random() > (CHATTINESS[kind] ?? 1)) return;
    this.say(this.next(kind, lines), { x, y }, 5000);
  }
  /** Something a game or a thrown robot has to say, right now. */
  shout(text: string, x: number, y: number) {
    this.say(text, { x, y }, 1900);
  }
  ambient(world?: WorldId) {
    const list = world ? [...AMBIENT, ...LOCAL[world]] : AMBIENT;
    this.say(this.next(`ambient-${world}`, list), undefined, 7500);
  }
  get busy() {
    return this.line !== null;
  }
}
export const murmur = new Murmur();

export function Murmurs({ world, quiet }: { world?: WorldId; quiet?: boolean }) {
  const line = useSyncExternalStore(murmur.subscribe, murmur.get, () => null);
  const still = useStill();

  useEffect(() => {
    if (!world || quiet) return;
    let id: ReturnType<typeof setTimeout>;
    const wait = (s: number) => {
      id = setTimeout(() => {
        if (!murmur.busy && !document.hidden) murmur.ambient(world);
        wait(PACE.min + Math.random() * (PACE.max - PACE.min));
      }, s * 1000);
    };
    wait(PACE.first);
    return () => clearTimeout(id);
  }, [world, quiet]);
  useEffect(() => murmur.hush, []);

  const lift = still ? 0 : 10;
  return (
    <div role="status" className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      <AnimatePresence mode="popLayout">
        {line && (
          <motion.p
            key={line.id}
            initial={{ opacity: 0, y: lift }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -lift }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className="absolute w-max max-w-[min(19rem,calc(100%-2rem))] rounded-leaf bg-cream px-4 py-2.5 text-center text-pretty text-forest"
            style={
              line.at
                ? {
                    // Keep the note fully on screen, just above whatever said it.
                    left: `clamp(1rem, ${line.at.x}px - 9.5rem, 100% - 20rem)`,
                    bottom: `clamp(6rem, calc(100% - ${line.at.y - 44}px), calc(100% - 9rem))`,
                  }
                : { left: 0, right: 0, marginInline: "auto", top: "max(5.5rem, 14%)" }
            }
          >
            {line.text}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
