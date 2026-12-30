"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { type Cup, ROUNDS, advance, draw, match } from "@/arena/cup";
import { FIGHTERS, type FighterId, ROSTER } from "@/arena/fighters";
import { type Cause, FULL_CHARGE, type ItemId } from "@/arena/sim";
import type { Bout } from "@/arena/stage";
import { type WorldId, worldById } from "@/content/worlds";
import { tally, useStill, useTally } from "@/lib/store";
import { loadScene } from "@/scenes";
import { Icon } from "./icons";
import { Portrait } from "./portrait";
import { SceneHost } from "./scene-host";
import { TravelLink } from "./travel";
import { Sound, useAmbience } from "./world";

const ITEMS: { id: ItemId; name: string; does: string }[] = [
  { id: "sheep", name: "Sheep", does: "hurts" },
  { id: "token", name: "Token", does: "helps whoever grabs it" },
  { id: "sign", name: "429", does: "stuns" },
];
/** "Finished off by …" */
const CAUSES: Record<Cause, string> = {
  jab: "a very small punch",
  cross: "a right hook",
  kick: "a boot to the chassis",
  uppercut: "an uppercut",
  flykick: "a flying kick",
  headbutt: "a headbutt",
  refactor: "an unrequested refactor",
  right: "kindness",
  dash: "an em dash",
  cite: "a citation",
  glue: "glue pizza",
  twin: "the other head",
  rebrand: "a rebrand",
  roast: "a roast",
  think: "one very well-reasoned hit",
  fork: "a fork",
  spit: "open-source spit",
  gust: "a light breeze",
  tab: "autocomplete",
  sheep: "a sheep",
  sign: "a rate limit",
  stampede: "a sheep stampede",
  wall: "the edge of the screen",
};

interface Stage { world: WorldId; pair: [FighterId, FighterId]; run: number }
interface Verdict { won: boolean; cause: Cause; left: number; round: number }
type Phase = "pick" | "bracket" | "fight" | "over" | "end";

const demo = (you: FighterId): [FighterId, FighterId] => [you, you === "chad" ? "gemini" : "chad"];
const seed = () => Math.floor(Math.random() * 1e6);

export function Arena() {
  const still = useStill();
  const [you, setYou] = useState<FighterId>("gemini");
  const [phase, setPhase] = useState<Phase>("pick");
  const [cup, setCup] = useState<Cup | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [stage, setStage] = useState<Stage>({ world: "countryside", pair: demo("gemini"), run: 1 });
  /** Which laid-out fight is ready to start. */
  const [ready, setReady] = useState(0);
  const [no3d, setNo3d] = useState(false);
  const [item, setItem] = useState<ItemId>("sheep");
  const [charge, setCharge] = useState(2);
  const [news, setNews] = useState("");
  const header = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const fight = useRef<HTMLButtonElement>(null);
  const bout = useRef<Bout | null>(null);
  const live = useRef({ stage, cup });
  const { world, pair, run } = stage;
  useAmbience(world);

  useEffect(() => {
    bout.current = {
      pair: demo("gemini"),
      world: "countryside",
      item: "sheep",
      final: false,
      calm: false,
      begin() {},
      toss() {},
      covered: () => panel.current?.offsetHeight ?? 0,
      ready: () => setReady(live.current.stage.run),
      // Every frame, so it goes straight to the page rather than through React.
      tick(sim) {
        const bars = header.current?.querySelectorAll<HTMLElement>("[data-bar]");
        if (bars) sim.f.forEach((b, i) => show(bars[i], b.hp, b.meter));
        setCharge(Math.floor(sim.charge));
      },
      tell(e) {
        const name = "side" in e ? FIGHTERS[live.current.stage.pair[e.side]].name : "";
        if (e.type === "ko") setNews(`${name} is out of tokens.`);
        else if (e.type === "stampede") setNews("Sheep stampede!");
        else if (e.type === "stun") setNews(`${name} is stunned.`);
      },
      done(sim) {
        const now = live.current.cup!;
        const won = sim.loser!.side === 1;
        const next = advance(now, won, seed());
        tally.add("wins", sim.foe(sim.loser!).who.id);
        if (next.rounds.at(-1)!.length === 1) tally.add("cups", next.rounds.at(-1)![0]);
        setVerdict({ won, cause: sim.cause!, left: Math.ceil(sim.foe(sim.loser!).hp), round: now.rounds.length - 1 });
        setCup(next);
        setPhase("over");
      },
    };
  }, []);
  useEffect(() => {
    live.current = { stage, cup };
    Object.assign(bout.current!, { calm: still, item, pair, world, final: phase !== "pick" && (cup?.rounds.length ?? 0) >= 3 });
  }, [still, item, stage, cup, pair, world, phase]);

  // It can't take focus until it's enabled, which is a moment after the bracket opens.
  useEffect(() => {
    if (phase === "bracket" && ready === run) fight.current?.focus({ preventScroll: true });
  }, [phase, ready, run]);

  const lay = (where: WorldId, who: [FighterId, FighterId]) => setStage((s) => ({ world: where === "dream" && no3d ? "storybook" : where, pair: who, run: s.run + 1 }));
  const choose = (id: FighterId) => {
    if (id === you) return;
    setYou(id);
    lay("countryside", demo(id));
  };
  const enter = () => {
    const fresh = draw(you, seed());
    setCup(fresh);
    setPhase("bracket");
    lay("countryside", match(fresh)!);
  };
  const onward = () => {
    lay(cup!.rounds.length === 2 ? (Math.random() < 0.5 ? "pixel" : "storybook") : "dream", match(cup!)!);
    setPhase("bracket");
  };
  const repick = () => {
    setCup(null);
    setPhase("pick");
    lay("countryside", demo(you));
  };
  const start = () => {
    // Space throws things from here on, so it mustn't press the button that was just clicked.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    setNews(`${FIGHTERS[pair[0]].name} against ${FIGHTERS[pair[1]].name}. Fight!`);
    setPhase("fight");
    bout.current!.begin();
  };

  const place = worldById(world)!;
  return (
    <main className="fixed inset-0 overflow-hidden bg-mint">
      <h1 className="sr-only">The Grass Cup</h1>
      <SceneHost
        key={world}
        load={loadScene[world]}
        crisp={world === "pixel"}
        poster={`/posters/${world}-wide.webp`}
        alt={`${FIGHTERS[pair[0]].name} and ${FIGHTERS[pair[1]].name} face each other. ${place.alt}`}
        onFail={() => {
          setNo3d(true);
          if (world === "dream") lay("storybook", pair);
        }}
        game={{
          run,
          load: () => import("@/arena/stage").then((m) => m.createStage(bout.current!)),
          on: { best: () => 0, score() {}, stat() {}, begun() {}, over() {} },
        }}
      />
      <p role="status" className="sr-only">{news}</p>

      <header ref={header} className="pointer-events-none absolute inset-x-0 top-0 z-20 grid grid-cols-2 items-start gap-x-3 gap-y-2 p-[max(1rem,env(safe-area-inset-top))_max(1rem,env(safe-area-inset-right))_0_max(1rem,env(safe-area-inset-left))] sm:grid-cols-[auto_1fr_1fr_auto]">
        <TravelLink href="/" className="btn-float pointer-events-auto size-12 justify-self-start" aria-label="Leave" title="Leave">
          <Icon name="leave" />
        </TravelLink>
        <Bar id={pair[0]} mine hidden={phase !== "fight" && phase !== "over"} className="max-sm:order-3" />
        <Bar id={pair[1]} flip hidden={phase !== "fight" && phase !== "over"} className="max-sm:order-4" />
        <div data-ui className="pointer-events-auto flex justify-self-end rounded-full bg-cream text-forest">
          <Sound />
        </div>
      </header>
      {phase === "pick" && (
        <p className="pointer-events-none absolute inset-x-0 top-[max(1.1rem,env(safe-area-inset-top))] z-10 text-center text-[clamp(1.9rem,7vw,3.75rem)] short:hidden leading-none text-sun [paint-order:stroke] [-webkit-text-stroke:10px_#1d1a26]">The Grass Cup</p>
      )}

      <AnimatePresence>
        {phase === "pick" && (
          <motion.div
            key="pick"
            ref={panel}
            data-ui
            initial={{ opacity: 0, y: still ? 0 : 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            className="absolute inset-x-0 bottom-0 z-20 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-4"
          >
            <Roster you={you} choose={choose} enter={enter} />
          </motion.div>
        )}
        {(phase === "bracket" || phase === "end") && cup && (
          <motion.div
            key="bracket"
            data-ui
            initial={{ opacity: 0, y: still ? 0 : 60 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: still ? 0 : 60, transition: { duration: 0.18 } }}
            transition={{ type: "spring", stiffness: 260, damping: 24 }}
            className="absolute inset-0 z-30 grid place-items-center overflow-y-auto p-4 pt-20 short:pt-3"
          >
            <Bracket cup={cup} />
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 short:mt-2">
              {phase === "bracket" ? (
                <button ref={fight} type="button" className="btn-cta border-4 border-[#1d1a26]" disabled={ready !== run} onClick={start}>
                  {ready === run ? `Fight ${FIGHTERS[pair[1]].name}` : "Walking there…"}
                </button>
              ) : (
                <>
                  <button type="button" autoFocus className="btn-cta border-4 border-[#1d1a26]" onClick={enter}>
                    Go again with {FIGHTERS[you].name}
                  </button>
                  <button type="button" className="btn-float h-13 px-6 text-lg" onClick={repick}>
                    Pick someone else
                  </button>
                </>
              )}
            </div>
          </motion.div>
        )}
        {phase === "fight" && (
          <motion.div
            key="items"
            data-ui
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center justify-center gap-2 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] short:flex-row short:pb-2"
          >
            <p className="flex items-center gap-3 rounded-leaf bg-forest px-5 py-1.5 text-center text-cream">
              <span className="short:sr-only">Tap the field to throw it in</span>
              <span className="flex gap-1" role="img" aria-label={`${charge} of ${FULL_CHARGE} throws left`}>
                {Array.from({ length: FULL_CHARGE }, (_, i) => (
                  <span key={i} className={`size-3.5 rounded-full border-2 border-sun ${i < charge ? "bg-sun" : ""}`} />
                ))}
              </span>
            </p>
            <div className="pointer-events-auto flex gap-2">
              {ITEMS.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  aria-pressed={item === q.id}
                  title={`${q.name}: ${q.does}`}
                  // Pressing the one you're already holding throws it at the other fighter.
                  onClick={() => (item === q.id ? bout.current!.toss({ side: 1 }) : setItem(q.id))}
                  className="item-btn"
                >
                  <span className="block text-xl leading-tight">{q.name}</span>
                  <span className="block text-sm leading-tight max-sm:hidden short:hidden">{q.does}</span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
        {phase === "over" && verdict && <Result key="over" verdict={verdict} pair={pair} still={still} onward={onward} finish={() => setPhase("end")} />}
      </AnimatePresence>
    </main>
  );
}

function Roster({ you, choose, enter }: { you: FighterId; choose: (id: FighterId) => void; enter: () => void }) {
  const { wins, cups } = useTally();
  const f = FIGHTERS[you];
  const record = [cups[you] && `${cups[you]} ${cups[you] === 1 ? "cup" : "cups"}`, wins[you] && `${wins[you]} ${wins[you] === 1 ? "win" : "wins"}`].filter(Boolean).join(", ");
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-3 short:gap-2">
      <ul aria-label="Pick your fighter" className="grid grid-cols-4 gap-2 sm:grid-cols-8">
        {ROSTER.map((id) => (
          <li key={id}>
            <button type="button" aria-pressed={id === you} onClick={() => choose(id)} className="roster-card block w-full" style={{ "--own": FIGHTERS[id].color } as React.CSSProperties}>
              <Portrait id={id} className="mx-auto block h-[clamp(3.4rem,13vh,7rem)] w-full" />
              <span className="block truncate border-t-4 border-[#1d1a26] bg-cream px-0.5 py-0.5 text-[clamp(0.72rem,2.9vw,1.05rem)] leading-tight short:sr-only">{FIGHTERS[id].name}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-4 rounded-leaf bg-forest px-5 py-3 text-cream max-sm:flex-col max-sm:gap-2 max-sm:text-center short:flex-row short:py-1.5 short:text-left">
        <p className="text-balance" aria-live="polite">
          <span className="text-2xl leading-tight text-sun">{f.name}</span>
          {record && <span className="text-base"> ({record})</span>}
          <span className="block leading-snug short:hidden">{f.bio}</span>
        </p>
        <button type="button" className="btn-cta shrink-0 short:min-h-11" onClick={enter}>
          Enter the cup
        </button>
      </div>
    </div>
  );
}

function Bracket({ cup }: { cup: Cup }) {
  const champion = cup.rounds[3]?.[0];
  const now = cup.rounds.length - 1;
  const title = champion ? `${FIGHTERS[champion].name} wins the cup` : ROUNDS[now];
  return (
    <section className="w-full max-w-3xl rounded-[2.5rem_0.6rem_2.5rem_0.6rem] border-4 border-[#1d1a26] bg-cream px-3 py-4 text-forest sm:px-7 sm:py-6 short:py-2">
      <h2 className="text-center text-[clamp(1.9rem,7vw,3.25rem)] leading-none short:text-2xl">{title}</h2>
      <div className="mt-4 grid grid-cols-4 gap-2 sm:gap-5 short:mt-1">
        {[8, 4, 2, 1].map((n, r) => (
          <ol key={n} aria-label={ROUNDS[r] ?? "Champion"} className="flex flex-col justify-around gap-1.5 short:gap-0.5">
            {Array.from({ length: n }, (_, i) => {
              const id = cup.rounds[r]?.[i];
              const next = cup.rounds[r + 1];
              return (
                <li
                  key={i}
                  // Pairs sit closer together than strangers.
                  className={`slot h-[clamp(2rem,6.2vh,3.25rem)] short:h-7 ${n > 2 && i % 2 ? "mb-1.5 short:mb-0" : ""} ${n === 1 ? "sm:h-20 sm:text-xl" : ""}`}
                  data-you={id === cup.you}
                  data-out={!!id && !!next && !next.includes(id)}
                  style={id ? ({ "--own": FIGHTERS[id].color } as React.CSSProperties) : undefined}
                >
                  {id ? (
                    <>
                      <Portrait id={id} bust className="aspect-square h-full shrink-0 border-r-[3px] border-[#1d1a26] max-sm:w-full max-sm:border-0" />
                      <span className="truncate max-sm:sr-only">{FIGHTERS[id].name}</span>
                    </>
                  ) : (
                    <span className="mx-auto pl-2 opacity-50">?</span>
                  )}
                </li>
              );
            })}
          </ol>
        ))}
      </div>
    </section>
  );
}

/** Paints one fighter's bars. */
function show(bar: HTMLElement, hp: number, meter: number) {
  const at = `${Math.ceil(hp)}`;
  if (bar.dataset.bar !== at) {
    bar.dataset.bar = at;
    bar.querySelector("[role=meter]")!.setAttribute("aria-valuenow", at);
    bar.style.setProperty("--hp", `${hp / 100}`);
  }
  bar.style.setProperty("--power", `${Math.round(meter) / 100}`);
  bar.dataset.full = `${meter >= 100}`;
}

function Bar({ id, flip, mine, hidden, className }: { id: FighterId; flip?: boolean; mine?: boolean; hidden: boolean; className: string }) {
  const f = FIGHTERS[id];
  return (
    <div data-bar="100" className={`${className} ${flip ? "text-right" : ""} ${hidden ? "invisible" : ""}`}>
      <div
        role="meter"
        aria-label={`${f.name}’s health`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={100}
        className={`health relative h-7 overflow-hidden sm:h-9 ${flip ? "[--from:left]" : "[--from:right]"}`}
      >
        <span className="health-lag" />
        <span className="health-now" style={{ background: f.color }} />
      </div>
      <div className={`meter mt-1 h-2.5 w-3/5 overflow-hidden ${flip ? "ml-auto [--from:left]" : "[--from:right]"}`} title="Special move">
        <span className="meter-now" />
      </div>
      <p className="mt-1 text-2xl leading-none text-cream [paint-order:stroke] [-webkit-text-stroke:6px_#1d1a26] sm:text-3xl">
        {f.name}
        {mine && <span className="text-lg text-sun"> (you)</span>}
      </p>
    </div>
  );
}

function Result({ verdict, pair, still, onward, finish }: { verdict: Verdict; pair: [FighterId, FighterId]; still: boolean; onward: () => void; finish: () => void }) {
  const { won, cause, left, round } = verdict;
  const [you, them] = pair.map((id) => FIGHTERS[id].name);
  const champion = won && round === 2;
  const [copied, setCopied] = useState(false);
  const next = useRef<HTMLButtonElement>(null);
  useEffect(() => next.current?.focus({ preventScroll: true }), []);

  const share = async () => {
    const url = `${location.origin}/arena`;
    const text = champion
      ? `${you} won the Grass Cup, finishing ${them} with ${CAUSES[cause]}. My AI touched grass and won.`
      : won
        ? `${you} just beat ${them} with ${CAUSES[cause]} in the Grass Cup.`
        : `${you} got knocked out of the Grass Cup by ${them}, with ${CAUSES[cause]}. I had money on that.`;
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
    <motion.section
      data-ui
      role="status"
      initial={{ opacity: 0, y: still ? 0 : 90, rotate: still ? 0 : -4 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.12 } }}
      transition={{ type: "spring", stiffness: 280, damping: 19 }}
      className={`absolute inset-x-4 bottom-[max(1rem,3vh)] z-30 mx-auto max-w-lg rounded-[2.5rem_0.6rem_2.5rem_0.6rem] border-4 border-[#1d1a26] px-6 py-5 text-center text-forest sm:px-8 short:max-w-md short:py-3 ${champion ? "bg-sun" : "bg-cream"}`}
    >
      <h2 className="text-[clamp(2.1rem,min(9vw,11vh),3.5rem)] leading-none text-balance">{champion ? `${you} wins the Grass Cup!` : won ? `${you} wins` : `${you} is out`}</h2>
      <p className="mt-2 text-lg text-balance">
        {won ? `${them} was finished off by ${CAUSES[cause]}. ${you} had ${left}% left.` : `Knocked out in the ${ROUNDS[round].toLowerCase()} by ${CAUSES[cause]}. ${them} had ${left}% left.`}
      </p>
      <div className="mt-4 flex flex-wrap justify-center gap-2 short:mt-2">
        <button ref={next} type="button" className="btn-primary h-13 px-8 text-lg" onClick={won && !champion ? onward : finish}>
          {champion ? "See the bracket" : won ? `On to the ${ROUNDS[round + 1].toLowerCase()}` : "See who won it"}
        </button>
        <button type="button" className="btn-quiet h-13 bg-sprout/60 px-6 text-lg" onClick={share}>
          {copied ? "Copied" : "Share the result"}
        </button>
      </div>
    </motion.section>
  );
}
