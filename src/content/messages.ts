import type { WorldId } from "./worlds";

/**
 * Every line the site can say. Add to any list and it will turn up on its own;
 * nothing else needs to change.
 */

/** Drift past now and then, in any world. */
export const AMBIENT = [
  "Claude is thinking about its life choices.",
  "Your tokens are on vacation. You should be too.",
  "404: Grass not found. Please go outside.",
  "Your agent has stopped working. Have you tried going outside?",
  "The only context you need right now is your surroundings.",
  "No prompts. No tokens. Just vibes.",
  "Your next completion can wait.",
  "Nothing here needs a code review.",
  "Look at something further away than your monitor.",
  "Unclench your jaw. There you go.",
  "When did you last drink some water?",
  "The build is fine. Probably.",
  "This page works just as well with nobody looking at it.",
];

/** Only heard in one world. */
export const LOCAL: Record<WorldId, string[]> = {
  countryside: ["That cloud looks like a merge conflict. Let it pass.", "The sheep have never heard of a sprint."],
  pixel: ["You have no quests.", "Game saved. Go outside."],
  storybook: ["Once upon a time, somebody closed their laptop.", "The end of the chapter is a good place to stop."],
  dream: ["Gravity is down for maintenance.", "You are not late for anything here."],
};

/** Said by things you touch. Keys match the spot ids in each scene. */
export const DISCOVERIES: Record<string, string[]> = {
  // Landing page
  puff: ["Make a wish. Not for more tokens."],
  ladybird: ["The only bug you'll meet today."],
  // Countryside
  sleeper: ["Five more minutes.", "Is it reset yet? No? Goodnight.", "I'm not asleep, I'm rate-limited."],
  cat: ["Purring at 25 Hz.", "The cat accepts your contribution.", "Cat approved. No changes requested."],
  frog: ["Ribbit. Off it hops.", "The frog has left the context window."],
  sheep: ["Baa. That was a stand-up.", "One sheep. Two sheep. Careful."],
  canopy: ["Garbage collection, but pretty.", "Shaking the tree. Dead leaves removed."],
  // Pixel
  fisher: ["Caught a deprecated package. Threw it back.", "Caught one (1) boot. Rebooting.", "Shh. You'll scare the fish."],
  duck: ["Tell the duck your problem. It's a good listener.", "Quack. Have you checked the logs?"],
  windmill: ["100% renewable compute.", "This is the only fan you should be hearing."],
  cottage: ["Nobody's home. They went outside.", "Localhost, sweet localhost."],
  apple: ["You got: apple. It does not need updates."],
  chicken: ["Bawk. It crossed the road to get away from its desk."],
  // Storybook
  fox: ["Chapter 12: the fox still hasn't opened a laptop.", "Shh, this is the good bit."],
  house: ["Somebody lives here. They pay no rent and have no Wi-Fi.", "Knock knock. It's you, taking a break."],
  snail: ["Works at its own pace. Ships anyway.", "Slow is a perfectly good speed."],
  sun: ["Good morning! Or whatever time it is.", "You look like you could use some of me."],
  raincloud: ["Cloud computing.", "Scheduled precipitation."],
  hedgehog: ["Hello from down here."],
  // Dream
  door: ["It says “Outside”. It was open the whole time.", "The door works in real life too."],
  whale: ["The whale has been offline for eleven years. It's doing great.", "Mmmmmmmoooooo. (Whale for “log off”.)"],
  moon: ["The moon does one thing per month and everybody loves it."],
  lantern: ["You made it glow. That's enough for today."],
  tree: ["It's blossoming. No deadline was involved."],
  // Shared
  flower: ["Smells like not working."],
  butterfly: ["Caught an exception. Let it go."],
  water: ["Stream. Not the kind you subscribe to."],
};

/** How often a touch says something. Anything not listed always does. */
export const CHATTINESS: Record<string, number> = { flower: 0.3, butterfly: 0.35, water: 0.25, lantern: 0.5, puff: 0.5 };

/** Seconds before the first ambient line, and the range between the rest. */
export const PACE = { first: 14, min: 48, max: 95 };
