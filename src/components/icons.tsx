/** A small set drawn for this site: 24px, 2px round strokes. */
const paths = {
  worlds: "M4 18c3-6 6-6 8-2 2-6 5-7 8-3M4 18h16M16 7.5a1.5 1.5 0 1 0 .01 0",
  sound: "M5 10v4h3l4 3.5v-11L8 10H5ZM15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10",
  mute: "M5 10v4h3l4 3.5v-11L8 10H5ZM16 10l4 4M20 10l-4 4",
  wind: "M4 9h9a2.5 2.5 0 1 0-2.4-3.2M4 13h13a2.5 2.5 0 1 1-2.4 3.2M4 17h6",
  still: "M9 7v10M15 7v10",
  say: "M5 6h14v9h-7l-4 3.5V15H5V6Z",
  leave: "M10 5H5v14h5M10 12h9M16 8.5l3.5 3.5-3.5 3.5",
  play: "M8 6.5v11l9-5.5-9-5.5Z",
  reset: "M6 12a6 6 0 1 0 2-4.5M8 4v4h4",
  dice: "M4 9h9a2.5 2.5 0 1 0-2.4-3.2M4 13h13a2.5 2.5 0 1 1-2.4 3.2",
} as const;
export type IconName = keyof typeof paths;

export const Icon = ({ name }: { name: IconName }) => (
  <svg aria-hidden viewBox="0 0 24 24" className="size-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]} />
  </svg>
);
