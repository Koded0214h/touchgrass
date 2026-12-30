"use client";

import { setPrefs, timer, usePrefs, useRemaining, useTimer } from "@/lib/store";
import { DURATIONS, clock } from "@/lib/timer";
import { Icon } from "./icons";

/** Pick a length, start, and forget about it. */
export function BreakDock({ faded }: { faded: boolean }) {
  const t = useTimer();
  const { minutes } = usePrefs();
  if (t.status === "done") return null;

  if (t.status === "idle")
    return (
      <form
        data-ui
        className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-2 rounded-[1.75rem] sm:gap-x-3 bg-cream p-2 text-forest"
        onSubmit={(e) => {
          e.preventDefault();
          timer.start(minutes);
        }}
      >
        <fieldset className="flex items-center">
          <legend className="sr-only">Break length in minutes</legend>
          {DURATIONS.map((m) => (
            <label key={m} className="relative cursor-pointer">
              <input type="radio" name="minutes" value={m} checked={minutes === m} onChange={() => setPrefs({ minutes: m })} className="peer absolute inset-0 cursor-pointer opacity-0" />
              <span className="grid h-12 min-w-10 place-items-center rounded-full px-1 sm:min-w-12 sm:px-2 text-lg transition-colors peer-checked:bg-sprout peer-focus-visible:outline-3 peer-focus-visible:-outline-offset-3 peer-focus-visible:outline-forest hover:bg-sprout/50 peer-checked:hover:bg-sprout">
                {m}
                <span className="sr-only"> minutes</span>
              </span>
            </label>
          ))}
          <span aria-hidden className="pr-2 pl-1">
            min<span className="max-sm:hidden">utes</span>
          </span>
        </fieldset>
        <button type="submit" className="btn-primary h-12 px-4 max-[22rem]:w-full sm:px-6">
          Start break
        </button>
      </form>
    );

  const paused = t.status === "paused";
  return (
    <div data-ui className="flex items-center gap-1 rounded-full bg-cream p-2 pl-6 text-forest transition-opacity duration-700" style={{ opacity: faded ? 0.82 : 1 }}>
      <Remaining paused={paused} />
      <div className={`flex overflow-hidden transition-[max-width,opacity] duration-500 has-[:focus-visible]:max-w-60 has-[:focus-visible]:opacity-100 ${faded ? "pointer-events-none max-w-4 opacity-0" : "max-w-60 opacity-100"}`}>
        <button type="button" className="btn-quiet ml-3 h-12 gap-2 px-4" onClick={paused ? timer.resume : timer.pause}>
          <Icon name={paused ? "play" : "still"} />
          {paused ? "Resume" : "Pause"}
        </button>
        <button type="button" className="btn-quiet size-12" aria-label="Reset timer" title="Reset timer" onClick={timer.reset}>
          <Icon name="reset" />
        </button>
      </div>
    </div>
  );
}

function Remaining({ paused }: { paused: boolean }) {
  const text = clock(useRemaining());
  return (
    <div role="timer" aria-label={`${text} left${paused ? ", paused" : ""}`} className={`flex h-12 items-center text-2xl ${paused ? "opacity-70" : ""}`}>
      {[...text].map((ch, i) => (
        <span key={i} aria-hidden className={`text-center ${ch === ":" ? "w-[0.35em]" : "w-[0.62em]"}`}>
          {ch}
        </span>
      ))}
    </div>
  );
}
