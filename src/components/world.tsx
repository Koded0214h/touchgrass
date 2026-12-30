"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ambience } from "@/audio/ambience";
import { type WorldInfo } from "@/content/worlds";
import { GAMES } from "@/games";
import { best, setPrefs, timer, useBest, usePrefs, useRemaining, useStill, useTimer } from "@/lib/store";
import { clock } from "@/lib/timer";
import { loadScene } from "@/scenes";
import { BreakDock } from "./break-dock";
import { Icon } from "./icons";
import { Murmurs, murmur } from "./murmurs";
import { SceneHost } from "./scene-host";
import { TravelLink, useTravel } from "./travel";

export function World({ info }: { info: WorldInfo }) {
  const t = useTimer();
  const active = t.status === "running";
  const awake = useAwake(active);
  const faded = active && !awake;
  useAmbience(info.id);
  const game = GAMES[info.id];
  const play = usePlay(info.id);
  const playing = play.run > 0;
  const done = t.status === "done";
  useEffect(() => {
    if (playing && done) murmur.shout("Break’s over. One more go won’t hurt.", window.innerWidth / 2, window.innerHeight * 0.3);
  }, [playing, done]);
  const record = useBest(info.id);

  useEffect(() => {
    timer.settle();
    setPrefs({ world: info.id });
  }, [info.id]);

  // Chime only when a break ends while we're here, not when returning to one that already has.
  const before = useRef(t.status);
  useEffect(() => {
    if (before.current === "running" && t.status === "done") ambience.effect("end");
    before.current = t.status;
  }, [t.status]);

  return (
    <main className="fixed inset-0 overflow-hidden">
      <TabTitle place={info.name} />
      <h1 className="sr-only">{info.name}</h1>
      <SceneHost key={info.id} load={loadScene[info.id]} poster={`/posters/${info.id}-wide.webp`} alt={info.alt} crisp={info.id === "pixel"} game={{ load: game.load, run: play.run, on: play.on }} />
      <Murmurs world={info.id} quiet={playing || t.status === "done"} />

      <div
        className={`pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 p-[max(1rem,env(safe-area-inset-top))_max(1rem,env(safe-area-inset-right))_0_max(1rem,env(safe-area-inset-left))] transition-opacity duration-700 has-[:focus-visible]:opacity-100 ${faded ? "opacity-0" : ""}`}
      >
        {playing ? (
          <button type="button" className="btn-float pointer-events-auto h-12 gap-2 px-4" onClick={play.quit}>
            <Icon name="leave" />
            <span className="max-sm:sr-only">Stop playing</span>
          </button>
        ) : (
          <TravelLink href="/worlds" className={`btn-float h-12 gap-2 px-4 ${faded ? "" : "pointer-events-auto"}`}>
            <Icon name="worlds" />
            <span className="max-[23rem]:sr-only">Worlds</span>
          </TravelLink>
        )}
        <div data-ui className={`flex rounded-full bg-cream text-forest ${faded ? "" : "pointer-events-auto"}`}>
          <Sound />
          {!playing && (
            <>
              <Motion />
              <button type="button" className="btn-quiet size-12" aria-label="Say something" title="Say something" onClick={() => murmur.ambient(info.id)}>
                <Icon name="say" />
              </button>
              <TravelLink href="/" className="btn-quiet size-12" aria-label="Leave" title="Leave">
                <Icon name="leave" />
              </TravelLink>
            </>
          )}
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] *:pointer-events-auto">
        {!playing && (
          <div className="flex flex-col items-center gap-3">
            {t.status !== "done" && (
              <button type="button" className={`btn-cta gap-3 transition-opacity duration-700 ${faded ? "pointer-events-none opacity-0 focus-visible:opacity-100" : ""}`} onClick={play.start}>
                <Icon name="play" />
                {game.name}
                {record > 0 && <span className="text-base opacity-75">best {game.result(record)}</span>}
              </button>
            )}
            <BreakDock faded={faded} />
          </div>
        )}
        <AnimatePresence>{t.status === "done" && !playing && <WelcomeBack />}</AnimatePresence>
      </div>

      {playing && <Hud play={play} info={info} />}
    </main>
  );
}

type Play = ReturnType<typeof usePlay>;

function usePlay(id: WorldInfo["id"]) {
  const [run, setRun] = useState(0);
  const [score, setScore] = useState(0);
  const [stat, setStat] = useState("");
  const [hint, setHint] = useState(true);
  const [end, setEnd] = useState<{ score: number; record: boolean } | null>(null);
  const start = () => {
    murmur.hush();
    // Space is a game control from here on, so it mustn't press the button that was just clicked.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    setEnd(null);
    setHint(true);
    setScore(0);
    setRun((n) => n + 1);
  };
  return {
    run, score, stat, hint, end, start,
    quit: () => {
      murmur.hush();
      setRun(0);
      setEnd(null);
    },
    on: {
      best: () => best.get(id),
      score: setScore,
      stat: setStat,
      begun: () => setHint(false),
      over: (n: number) => setEnd({ score: n, record: best.offer(id, n) }),
    },
  };
}

function Hud({ play, info }: { play: Play; info: WorldInfo }) {
  const game = GAMES[info.id];
  const still = useStill();
  const { quit, start, end } = play;
  const [copied, setCopied] = useState(false);
  const again = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && quit();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [quit]);
  useEffect(() => {
    if (end) again.current?.focus({ preventScroll: true });
  }, [end]);

  const share = async () => {
    const url = `${location.origin}/worlds/${info.id}`;
    const text = game.brag(end!.score);
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
      }
    } catch {
      // Closing the share sheet isn't an error.
    }
  };

  return (
    <>
      {!end && (
        <div className="pointer-events-none absolute inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-10 flex justify-center max-sm:top-[4.75rem]">
          <div className="rounded-leaf bg-cream px-6 py-1.5 text-center text-forest">
            <div className="text-4xl leading-none">{play.score}</div>
            {play.stat && <div className="text-base leading-snug">{play.stat}</div>}
          </div>
        </div>
      )}
      <AnimatePresence>
        {play.hint && !end && (
          <motion.p
            key="hint"
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute inset-x-0 bottom-[max(2rem,env(safe-area-inset-bottom))] z-10 mx-auto w-max max-w-[calc(100%-2rem)] rounded-leaf bg-sun px-6 py-3 text-center text-xl text-balance text-forest"
          >
            {game.hint}
          </motion.p>
        )}
        {end && (
          <motion.section
            key={play.run}
            data-ui
            role="status"
            initial={{ opacity: 0, y: still ? 0 : 60, rotate: still ? 0 : -3 }}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            exit={{ opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 20 }}
            className="absolute inset-x-4 bottom-[12vh] z-30 mx-auto max-w-md rounded-[2.5rem_0.6rem_2.5rem_0.6rem] bg-cream px-8 py-7 text-center text-forest"
          >
            <p className="text-lg">{end.record ? "New personal best" : `Your best is ${game.result(best.get(info.id))}`}</p>
            <h2 className="text-[clamp(3rem,14vw,4.75rem)] leading-none">{game.result(end.score)}</h2>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <button ref={again} type="button" className="btn-primary h-13 px-8 text-lg" onClick={start}>
                Again
              </button>
              <button type="button" className="btn-quiet h-13 bg-sprout/60 px-6 text-lg" onClick={share}>
                {copied ? "Copied. Go brag" : "Brag about it"}
              </button>
            </div>
            <button type="button" className="btn-plain mt-2" onClick={quit}>
              Back to the quiet
            </button>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}

function WelcomeBack() {
  const go = useTravel();
  const still = useStill();
  const { minutes } = usePrefs();
  return (
    <motion.section
      data-ui
      role="status"
      initial={{ opacity: 0, y: still ? 0 : 40 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }}
      className="mb-[6vh] w-full max-w-md rounded-[2.5rem_0.6rem_2.5rem_0.6rem] bg-cream px-8 py-8 text-center text-forest"
    >
      <h2 className="text-4xl text-balance">Welcome back, human.</h2>
      <p className="mt-2 text-lg">Your AI might be ready. But are you?</p>
      <div className="mt-6 flex flex-col items-center gap-1">
        <button
          type="button"
          className="btn-primary h-13 px-7 text-lg"
          onClick={() => {
            timer.reset();
            go("/");
          }}
        >
          Back to the trenches →
        </button>
        <button type="button" className="btn-quiet h-12 px-5" onClick={() => timer.start(Math.min(minutes, 5))}>
          Five more minutes
        </button>
      </div>
    </motion.section>
  );
}

export function Sound() {
  const { sound, volume } = usePrefs();
  return (
    <div className="group flex items-center">
      <button type="button" className="btn-quiet h-12 min-w-12 px-3" aria-pressed={sound} aria-label="Sound" title={sound ? "Mute" : "Turn sound on"} onClick={() => setPrefs({ sound: !sound })}>
        <Icon name={sound ? "sound" : "mute"} />
      </button>
      {sound && (
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={volume}
          aria-label="Volume"
          onChange={(e) => setPrefs({ volume: +e.target.value })}
          className="mr-2 h-12 w-20 cursor-pointer accent-moss sm:w-24"
        />
      )}
    </div>
  );
}

function Motion() {
  const still = useStill();
  const label = still ? "Resume motion" : "Pause motion";
  return (
    <button type="button" className="btn-quiet size-12" aria-label={label} title={label} onClick={() => setPrefs({ motion: still ? "on" : "off" })}>
      <Icon name={still ? "wind" : "still"} />
    </button>
  );
}

/** The tab title doubles as a quiet timer you can see from elsewhere. */
function TabTitle({ place }: { place: string }) {
  const t = useTimer();
  const left = clock(useRemaining());
  const title =
    t.status === "running" ? `${left} of grass left` : t.status === "paused" ? `Paused at ${left}` : t.status === "done" ? "Welcome back, human." : `${place} | Touch Grass`;
  useEffect(() => {
    // Next.js re-applies the page's own title after hydration, so hold on to ours.
    const set = () => {
      if (document.title !== title) document.title = title;
    };
    set();
    const watch = new MutationObserver(set);
    watch.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => watch.disconnect();
  }, [title]);
  return null;
}

/** False once nobody has touched anything for a while. */
function useAwake(active: boolean) {
  const [awake, setAwake] = useState(true);
  useEffect(() => {
    if (!active) return;
    let id: ReturnType<typeof setTimeout>;
    const stir = () => {
      setAwake(true);
      clearTimeout(id);
      id = setTimeout(() => setAwake(false), 5000);
    };
    stir();
    const events = ["pointermove", "pointerdown", "keydown"] as const;
    events.forEach((e) => window.addEventListener(e, stir));
    return () => {
      clearTimeout(id);
      events.forEach((e) => window.removeEventListener(e, stir));
    };
  }, [active]);
  return awake;
}

/** Plays the world's sound if it's wanted, and only once the page has been touched. */
export function useAmbience(world: WorldInfo["id"]) {
  const { sound, volume } = usePrefs();
  const level = useRef(volume);
  useEffect(() => {
    level.current = volume;
    ambience.setVolume(volume);
  }, [volume]);
  useEffect(() => {
    if (!sound) return;
    const begin = () => ambience.play(world, level.current);
    if (navigator.userActivation?.hasBeenActive) begin();
    const events = ["pointerup", "keydown"] as const;
    events.forEach((e) => window.addEventListener(e, begin, { once: true }));
    return () => {
      events.forEach((e) => window.removeEventListener(e, begin));
      ambience.stop();
    };
  }, [sound, world]);
}
