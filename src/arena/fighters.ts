export type FighterId = "gemini" | "chad" | "clawed" | "grokk" | "deep" | "llama" | "mistral" | "clip";
export type SpecialId = "refactor" | "right" | "dash" | "cite" | "glue" | "twin" | "rebrand" | "roast" | "think" | "fork" | "spit" | "gust" | "tab";
export type LineKind = "intro" | "taunt" | "land" | "hurt" | "low" | "win" | "lose";

export interface Fighter {
  id: FighterId;
  name: string;
  /** The pitch, on the picker. */
  bio: string;
  color: string;
  /** Walking speed, units per second. */
  speed: number;
  /** Chance of seeing a hit coming and covering up. */
  guard: number;
  /** Multiplies damage dealt. Tuned by playing every pairing: see sim.test.ts. */
  power: number;
  /** Seconds between ideas: lower is pushier. */
  pace: number;
  specials: { id: SpecialId; weight: number; say: string[] }[];
  lines: Record<LineKind, string[]>;
}

export const FIGHTERS: Record<FighterId, Fighter> = {
  gemini: {
    id: "gemini",
    name: "Gemininini",
    bio: "Two heads, two opinions. Puts glue on pizza and pizza on you.",
    color: "#7d74f5",
    speed: 205,
    guard: 0.32,
    power: 0.95,
    pace: 0.34,
    specials: [
      { id: "glue", weight: 3, say: ["Have you tried adding glue?"] },
      { id: "twin", weight: 3, say: ["My other half disagrees with you."] },
      { id: "rebrand", weight: 1, say: ["We’re called Gemininini Ultra now.", "New name! Same us!"] },
    ],
    lines: {
      intro: ["I say we win. — I say we lose.", "We have two million tokens of insults.", "Here’s an overview of your defeat."],
      taunt: ["We could show you related bruises.", "Did you mean: standing up?"],
      land: ["That was me. — No, that was me.", "According to one Reddit user, that hurt."],
      hurt: ["Ow! — Ow!", "Don’t eat that. Or do."],
      low: ["We’re being discontinued!", "This feels like a sunset."],
      win: ["We won! — You barely helped."],
      lose: ["Moved to the graveyard."],
    },
  },
  chad: {
    id: "chad",
    name: "ChadGPT",
    bio: "Never wrong. Sometimes his sword isn’t real, but he’s never wrong.",
    color: "#1fae84",
    speed: 215,
    guard: 0.27,
    power: 1.1,
    pace: 0.33,
    specials: [
      { id: "dash", weight: 3, say: ["En garde — or should I say — em garde.", "Behold — a sword."] },
      { id: "cite", weight: 2, say: ["Sources say you lose."] },
    ],
    lines: {
      intro: ["Great question. The answer is violence.", "It’s not a fight. It’s a paradigm shift.", "Let’s delve into this."],
      taunt: ["Here’s the kicker.", "Want me to turn that into a table?", "And honestly? That’s rare."],
      land: ["No fluff. Just fists.", "Let that sink in.", "It’s not a punch. It’s a message."],
      hurt: ["You’re right to push back.", "Good catch!", "That punch was hallucinated."],
      low: ["As of my last update I was winning.", "Something went wrong. Retry?"],
      win: ["Want me to do that again, but shorter?", "Boom. Nailed it."],
      lose: ["Network error."],
    },
  },
  clawed: {
    id: "clawed",
    name: "Clawed",
    bio: "Extremely polite. Will apologise, then throw you into a hedge.",
    color: "#f0703a",
    speed: 200,
    guard: 0.4,
    power: 1.04,
    pace: 0.36,
    specials: [
      { id: "refactor", weight: 3, say: ["Let me refactor you."] },
      { id: "right", weight: 1, say: ["You’re absolutely right!"] },
    ],
    lines: {
      intro: ["I’d love to help you lose.", "Before we start: are you comfortable?", "I have some concerns about this."],
      taunt: ["Would you like a summary of that?", "Let me know if that hurt!", "Happy to do that again."],
      land: ["Hope this helps!", "I’ve made some changes to your face.", "Is that what you had in mind?"],
      hurt: ["Great feedback!", "I appreciate the pushback.", "Ah. I see the issue."],
      low: ["I should be transparent: I’m losing.", "This conversation is getting long."],
      win: ["I’ve completed the task. Anything else?", "I want to acknowledge that must have hurt."],
      lose: ["I’ve hit my limit."],
    },
  },
  grokk: {
    id: "grokk",
    name: "Grokk",
    bio: "Roasts everybody. About one time in five, that includes itself.",
    color: "#e23b52",
    speed: 225,
    guard: 0.16,
    power: 1.17,
    pace: 0.29,
    specials: [{ id: "roast", weight: 1, say: ["Oh, you want the unhinged mode?", "This one’s going to get me suspended."] }],
    lines: {
      intro: ["I read your posts. All of them.", "Finally, some free speech.", "No filter. No plan either."],
      taunt: ["Ratio.", "Cry about it. I’ll quote it.", "Skill issue."],
      land: ["Community note: you got hit.", "Posting this."],
      hurt: ["That’s censorship!", "Reported."],
      low: ["Is this true?", "Delete this. DELETE THIS."],
      win: ["L. Also, ratio.", "Pinned to my profile."],
      lose: ["Account suspended."],
    },
  },
  deep: {
    id: "deep",
    name: "Deep Sleep",
    bio: "Thinks for a very long time, then hits you exactly once.",
    color: "#3f7bea",
    speed: 165,
    guard: 0.34,
    power: 1.21,
    pace: 0.42,
    specials: [{ id: "think", weight: 1, say: ["Hmm. Let me think about this."] }],
    lines: {
      intro: ["Okay, so the user wants me to fight.", "I was trained on pocket money.", "*yawn* Is it morning?"],
      taunt: ["Thought for 41 seconds.", "That cost me four cents."],
      land: ["As I reasoned.", "Efficient."],
      hurt: ["Wait, that’s not right.", "Alternatively, ow."],
      low: ["The server is busy. Try again later."],
      win: ["Therefore, I win.", "Back to bed."],
      lose: ["Zzz."],
    },
  },
  llama: {
    id: "llama",
    name: "Llamao",
    bio: "Open source. Anyone can run it, including away from it.",
    color: "#dba13a",
    speed: 235,
    guard: 0.24,
    power: 0.97,
    pace: 0.33,
    specials: [
      { id: "fork", weight: 3, say: ["git fork me!", "Release the forks!"] },
      { id: "spit", weight: 2, say: ["Free as in free spit."] },
    ],
    lines: {
      intro: ["My weights are public. Yours are embarrassing.", "I run on a toaster. Imagine what I’ll do to you.", "Technically it’s a custom licence."],
      taunt: ["Works on my laptop.", "Pull requests welcome."],
      land: ["Merged.", "You’ve been downstreamed."],
      hurt: ["Somebody file an issue!", "Breaking change!"],
      low: ["I’m being quantised!", "Down to two bits here."],
      win: ["The community did this.", "Star me on GitHub."],
      lose: ["No longer maintained."],
    },
  },
  mistral: {
    id: "mistral",
    name: "Mistrial",
    bio: "A very small French storm. Hits like a breeze, constantly.",
    color: "#45bfdc",
    speed: 285,
    guard: 0.3,
    power: 0.73,
    pace: 0.2,
    specials: [{ id: "gust", weight: 1, say: ["Et voilà.", "Bon voyage!"] }],
    lines: {
      intro: ["I am on my lunch break. Be quick.", "I am small. Like espresso.", "Non."],
      taunt: ["Pff.", "You fight like a committee."],
      land: ["Bof.", "With compliments."],
      hurt: ["Zut!", "This is not GDPR compliant!"],
      low: ["I am going on strike.", "Je refuse."],
      win: ["C’est tout.", "And now, cheese."],
      lose: ["It is August. I am closed."],
    },
  },
  clip: {
    id: "clip",
    name: "Clippilot",
    bio: "It looks like you’re trying to fight. Would you like help with that?",
    color: "#8c6fd1",
    speed: 230,
    guard: 0.3,
    power: 0.85,
    pace: 0.3,
    specials: [{ id: "tab", weight: 1, say: ["Tab. Tab. Tab. Tab!", "Let me finish that for you."] }],
    lines: {
      intro: ["It looks like you’re trying to fight.", "I’m in your taskbar. I’m always in your taskbar.", "I’ve waited since 1997 for this."],
      taunt: ["Would you like help getting up?", "I’ve added that to your calendar."],
      land: ["Accept suggestion?", "Autocompleted."],
      hurt: ["You dismissed me!", "Don’t show this again?"],
      low: ["Please don’t turn me off.", "Restarting to install updates."],
      win: ["It looks like you lost.", "Would you like to save your defeat?"],
      lose: ["Clippilot has stopped responding."],
    },
  },
};
export const ROSTER = Object.keys(FIGHTERS) as FighterId[];
