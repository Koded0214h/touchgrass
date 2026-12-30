export type WorldId = "countryside" | "pixel" | "storybook" | "dream";

export interface WorldInfo {
  id: WorldId;
  name: string;
  /** One line shown on the picker. */
  line: string;
  /** Describes the scene for people who can't see it. */
  alt: string;
}

export const WORLDS: WorldInfo[] = [
  {
    id: "countryside",
    name: "Anime Countryside",
    line: "Yeet the Agent: slingshot your AI over some sheep.",
    alt: "A painted summer valley with towering clouds, a stream, and someone asleep under a large tree with a cat nearby.",
  },
  {
    id: "pixel",
    name: "Pixel World",
    line: "Bug Hunt: shoot the bugs before they ship to prod.",
    alt: "A pixel art lake at golden hour with a windmill, a cottage, ducks, and a small figure fishing from a dock.",
  },
  {
    id: "storybook",
    name: "Storybook World",
    line: "Stack Overflow: build a tower into space, with a fox on it.",
    alt: "A hand-drawn hillside with mushroom houses, a fox reading a book, a snail, and a smiling sun.",
  },
  {
    id: "dream",
    name: "Dream World",
    line: "Rate Limited: ride a whale through 429s and meetings.",
    alt: "Grassy islands floating above a sea of clouds, with a freestanding door and a whale swimming through the sky.",
  },
];

export const worldById = (id: string) => WORLDS.find((w) => w.id === id);
