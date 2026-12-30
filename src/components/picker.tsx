"use client";

import { useEffect } from "react";
import { WORLDS } from "@/content/worlds";
import { usePrefs } from "@/lib/store";
import { Anywhere } from "./landing";
import { TravelLink, useArrive } from "./travel";

/** One landscape, four hands: the horizon runs straight through every pane. */
export function Picker() {
  const { world } = usePrefs();
  const arrive = useArrive();
  useEffect(arrive, [arrive]);
  return (
    <main className="flex h-dvh min-h-[32rem] flex-col panes:min-h-[20rem] bg-mint text-forest">
      <header className="flex items-center justify-between gap-4 px-[max(1.25rem,3vw)] py-4">
        <h1 className="text-[clamp(1.6rem,3.4vw,2.75rem)] leading-tight">Pick your grass</h1>
        <div className="flex items-center gap-1">
          <TravelLink href="/" className="btn-quiet h-12 px-4 max-[26rem]:hidden">
            Back
          </TravelLink>
          <Anywhere className="btn-primary h-12 px-5">Surprise me</Anywhere>
        </div>
      </header>
      <ul className="flex min-h-0 flex-1 flex-col panes:flex-row">
        {WORLDS.map((w) => (
          <li key={w.id} className="pane relative min-h-0 min-w-0 flex-1 overflow-hidden">
            <TravelLink href={`/worlds/${w.id}`} className="group absolute inset-0 block outline-offset-[-6px]">
              <picture>
                <source media="(max-width: 639px), (orientation: portrait)" srcSet={`/posters/${w.id}-wide.webp`} />
                <img src={`/posters/${w.id}.webp`} alt={w.alt} className={`pane-art absolute top-0 left-1/2 h-full max-w-none object-cover ${w.id === "pixel" ? "[image-rendering:pixelated]" : ""}`} />
              </picture>
              <span className="absolute bottom-0 left-0 m-3 max-w-[21rem] rounded-leaf bg-cream px-4 py-2.5 panes:m-4">
                <span className="block text-lg leading-tight md:text-xl">{w.name}</span>
                <span className="pane-line text-pretty">{w.line}</span>
                {world === w.id && <span className="block text-moss">You were here last time</span>}
              </span>
            </TravelLink>
          </li>
        ))}
      </ul>
    </main>
  );
}
