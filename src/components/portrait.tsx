"use client";

import { useEffect, useRef } from "react";
import type { FighterId } from "@/arena/fighters";
import { Puppet } from "@/arena/puppet";
import { Sim } from "@/arena/sim";

/** A fighter standing still for once. `bust` crops to the head, for small sizes. */
export function Portrait({ id, bust, className }: { id: FighterId; bust?: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const paint = () => {
      const w = cv.clientWidth, h = cv.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      const c = cv.getContext("2d")!;
      const b = new Sim(id, id, 1).f[0];
      const puppet = new Puppet();
      puppet.update(b, 0.2, 1);
      const k = bust ? Math.max(w / 150, h / 150) : Math.min(w / 190, h / 262);
      c.setTransform(dpr * k, 0, 0, dpr * k, (w / 2 - (bust ? 8 : 4) * k) * dpr, (bust ? h / 2 + 156 * k : h - 5 * k) * dpr);
      puppet.draw(c, b, 0.2);
    };
    const ro = new ResizeObserver(paint);
    ro.observe(cv);
    return () => ro.disconnect();
  }, [id, bust]);
  return <canvas ref={ref} aria-hidden className={className} />;
}
