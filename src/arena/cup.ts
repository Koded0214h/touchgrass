import { rng } from "../scenes/util.ts";
import { type FighterId, ROSTER } from "./fighters.ts";
import { Sim } from "./sim.ts";

/** Who is in each round so far: eight, then four, then two, then the champion. */
export interface Cup {
  you: FighterId;
  rounds: FighterId[][];
}
export const ROUNDS = ["Quarter-final", "Semi-final", "Final"] as const;

export function draw(you: FighterId, seed: number): Cup {
  const r = rng(seed);
  const all = [...ROSTER];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return { you, rounds: [all] };
}

/** The match you're in this round, or null if you're out or it's over. */
export function match(cup: Cup): [FighterId, FighterId] | null {
  const now = cup.rounds.at(-1)!;
  const i = now.indexOf(cup.you);
  return now.length < 2 || i < 0 ? null : [cup.you, now[i ^ 1]];
}

/** Fights nobody watched still happened. */
export function settle(a: FighterId, b: FighterId, seed: number): FighterId {
  const s = new Sim(a, b, seed);
  s.on = true;
  for (let i = 0; i < 60 * 180 && !s.loser; i++) {
    s.step(1 / 60);
    s.events.length = 0;
  }
  return s.loser ? s.foe(s.loser).who.id : s.f[0].hp >= s.f[1].hp ? a : b;
}

/** Plays out the rest of the round. Once you're out, plays the rest of the cup. */
export function advance(cup: Cup, won: boolean, seed: number): Cup {
  const rounds = [...cup.rounds];
  let n = seed;
  do {
    const now = rounds.at(-1)!;
    const next: FighterId[] = [];
    for (let i = 0; i < now.length; i += 2) {
      const [a, b] = [now[i], now[i + 1]];
      if (rounds.length === cup.rounds.length && (a === cup.you || b === cup.you)) next.push(won === (a === cup.you) ? a : b);
      else next.push(settle(a, b, ++n * 7919));
    }
    rounds.push(next);
  } while (!won && rounds.at(-1)!.length > 1);
  return { ...cup, rounds };
}
