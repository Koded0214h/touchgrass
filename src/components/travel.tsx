"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ComponentProps, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useStill } from "@/lib/store";

const Travel = createContext<{ go: (href: string) => void; arrive: () => void }>({ go: () => {}, arrive: () => {} });

/** Navigate with the grass curtain. */
export const useTravel = () => useContext(Travel).go;
/** Tell the curtain that the new place is ready to be seen. */
export const useArrive = () => useContext(Travel).arrive;

const ROWS = [
  { color: "#86b957", delay: 0, seed: 1 },
  { color: "#4f9145", delay: 0.09, seed: 2 },
  { color: "#1f5335", delay: 0.18, seed: 3 },
];
const TIP = 200;

function blades(color: string, seed: number) {
  let d = "";
  let a = seed * 7919;
  const rnd = () => ((a = (a * 16807) % 2147483647) / 2147483647);
  for (let x = 0; x < 600; x += 13) {
    const h = 70 + rnd() * 120;
    const lean = (rnd() - 0.5) * 50;
    // Each blade is drawn three times so the strip tiles without a seam.
    for (const o of [-600, 0, 600])
      d += `M${x + o - 13} ${TIP + 2}Q${x + o - 7 + lean * 0.2} ${TIP - h * 0.6} ${(x + o + lean).toFixed(1)} ${(TIP - h).toFixed(1)}Q${(x + o + 9 + lean * 0.2).toFixed(1)} ${TIP - h * 0.6} ${x + o + 14} ${TIP + 2}Z`;
  }
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='600' height='${TIP}' viewBox='0 0 600 ${TIP}'><path fill='${color}' d='${d}'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export function TravelProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const still = useStill();
  const [to, setTo] = useState<string | null>(null);
  const pushed = useRef(false);
  const latest = useRef({ to, path });
  const strips = useMemo(() => ROWS.map((r) => blades(r.color, r.seed)), []);

  useEffect(() => {
    latest.current = { to, path };
  }, [to, path]);

  const go = useCallback((href: string) => {
    if (latest.current.to || href === latest.current.path) return;
    pushed.current = false;
    setTo(href);
  }, []);
  const arrive = useCallback(() => {
    // One frame of grace so the first picture is on screen before the grass parts.
    requestAnimationFrame(() => setTo((t) => (pushed.current ? null : t)));
  }, []);
  const covered = () => {
    if (!to || pushed.current) return;
    pushed.current = true;
    router.push(to);
  };
  // Never leave anyone stuck behind the grass.
  useEffect(() => {
    if (!to) return;
    const id = setTimeout(() => {
      if (!pushed.current) router.push(to);
      setTo(null);
    }, 6000);
    return () => clearTimeout(id);
  }, [to, router]);

  const value = useMemo(() => ({ go, arrive }), [go, arrive]);
  return (
    <Travel.Provider value={value}>
      {children}
      <AnimatePresence>
        {to &&
          (still ? (
            <motion.div
              key="fade"
              className="fixed inset-0 z-50 bg-fern"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              onAnimationComplete={covered}
            />
          ) : (
            <div key="grass" aria-hidden className="fixed inset-0 z-50 overflow-hidden">
              {ROWS.map((r, i) => (
                <motion.div
                  key={r.color}
                  className="absolute inset-x-0 h-full"
                  style={{ top: 0, background: r.color }}
                  initial={{ y: `calc(100% + ${TIP}px)` }}
                  animate={{ y: "0%", transition: { duration: 0.75, delay: r.delay, ease: [0.3, 0.7, 0.2, 1] } }}
                  exit={{ y: `calc(100% + ${TIP}px)`, transition: { duration: 0.85, delay: (ROWS.length - 1 - i) * 0.1, ease: [0.6, 0, 0.7, 0.3] } }}
                  onAnimationComplete={i === ROWS.length - 1 ? covered : undefined}
                >
                  <div className="absolute inset-x-0 bottom-full -mb-px bg-repeat-x" style={{ height: TIP, backgroundImage: strips[i] }} />
                </motion.div>
              ))}
            </div>
          ))}
      </AnimatePresence>
    </Travel.Provider>
  );
}

/** A real link (new tabs, prefetching and screen readers all work) that travels through the grass. */
export function TravelLink({ href, onClick, ...rest }: ComponentProps<typeof Link> & { href: string }) {
  const go = useTravel();
  return (
    <Link
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        go(href);
      }}
      {...rest}
    />
  );
}
