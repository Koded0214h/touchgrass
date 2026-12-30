"use client";

import { WORLDS, worldById } from "@/content/worlds";
import { usePrefs, useRemaining, useTimer } from "@/lib/store";
import { clock } from "@/lib/timer";
import { loadMeadow } from "@/scenes";
import { Murmurs } from "./murmurs";
import { RobotToy } from "./robot-toy";
import { SceneHost } from "./scene-host";
import { TravelLink, useTravel } from "./travel";

export function Landing() {
  const { world } = usePrefs();
  const known = world && worldById(world);
  const t = useTimer();
  const going = known && (t.status === "running" || t.status === "paused");
  return (
    <main className="relative h-dvh min-h-[22rem] portrait:min-h-[32rem] overflow-hidden">
      <SceneHost load={loadMeadow} layered alt="A sunny meadow seen from down in the long grass, with dandelions and distant hills.">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[66.5%] px-[6vw] max-sm:h-[63%] text-forest">
          <p className="pt-6 text-xl">Touch Grass</p>
          <h1 className="absolute bottom-0 leading-[0.86]">
            <span className="block text-[clamp(1.9rem,min(5.4vw,9vh),5.5rem)] leading-none max-sm:max-w-[7em] max-sm:text-[11.8vw]">Your AI needs a break.</span>
            <span data-perch className="mt-[0.04em] -ml-[0.04em] block text-[21vw] sm:text-[clamp(4rem,min(18.5vw,33vh),19rem)] tracking-[-0.03em] whitespace-nowrap">So do you.</span>
          </h1>
        </div>
        <RobotToy />
      </SceneHost>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-wrap items-end justify-between gap-x-10 sm:flex-nowrap gap-y-4 px-[6vw] pt-14 pb-[max(1.5rem,4vh)] text-cream max-sm:bg-linear-to-t max-sm:from-[#0f2e22] max-sm:from-35% max-sm:to-[#0f2e22]/0">
        <p className="max-w-[27rem] text-lg leading-snug text-pretty max-sm:text-base">
          Out of tokens? Go outside. Or throw a robot at some sheep. {going ? <Going /> : null}
        </p>
        <div className="flex flex-wrap items-center sm:shrink-0 gap-x-5 gap-y-1 *:pointer-events-auto">
          <TravelLink href={known ? `/worlds/${known.id}` : "/worlds"} className="btn-cta">
            Let’s touch grass
          </TravelLink>
          {known ? (
            <TravelLink href="/worlds" className="btn-plain">
              Try another world
            </TravelLink>
          ) : (
            <Anywhere className="btn-plain">Four worlds. Surprise me</Anywhere>
          )}
        </div>
      </div>
      <Murmurs />
    </main>
  );
}

function Going() {
  return <>Your break still has {clock(useRemaining())} left.</>;
}

/** Somewhere at random, but not where you went last time. */
export function Anywhere({ className, children }: { className?: string; children: React.ReactNode }) {
  const go = useTravel();
  const { world } = usePrefs();
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        const others = WORLDS.filter((w) => w.id !== world);
        go(`/worlds/${others[Math.floor(Math.random() * others.length)].id}`);
      }}
    >
      {children}
    </button>
  );
}
