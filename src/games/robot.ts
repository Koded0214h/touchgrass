import { type Ctx, TAU, disc } from "@/scenes/util";

export type Mood = "smug" | "panic" | "dizzy" | "asleep";

/** The agent. About 90 units tall, centred on its middle. */
export function drawRobot(c: Ctx, t: number, mood: Mood, flail = 0) {
  c.lineCap = "round";
  c.lineJoin = "round";
  const limb = (x: number, y: number, a: number, len: number) => {
    const ex = x + Math.sin(a) * len, ey = y + Math.cos(a) * len;
    c.strokeStyle = "#54636b";
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + Math.sin(a) * len * 0.5 + 4, y + Math.cos(a) * len * 0.5, ex, ey);
    c.stroke();
    c.fillStyle = "#f08a3c";
    disc(c, ex, ey, 6.5, 6);
  };
  const w = Math.sin(t * 24) * flail;
  limb(-20, 14, -0.7 - w * 1.4 - flail * 0.8, 24);
  limb(20, 14, 0.7 - w * 1.4 + flail * 0.8, 24);
  limb(-10, 32, -0.12 + w * 0.9, 17);
  limb(10, 32, 0.12 + w * 0.9, 17);
  const box = (x: number, y: number, bw: number, bh: number, r: number, fill: string) => {
    c.fillStyle = fill;
    c.beginPath();
    c.roundRect(x, y, bw, bh, r);
    c.fill();
  };
  box(-21, 4, 42, 32, 10, "#c9d5d8");
  box(-21, 24, 42, 12, 8, "#a3b4ba");
  c.fillStyle = mood === "panic" ? (Math.sin(t * 20) > 0 ? "#ff5a45" : "#7a2c25") : "#f6c945";
  disc(c, 0, 18, 5);
  c.strokeStyle = "#54636b";
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(0, -40);
  c.quadraticCurveTo(w * 8, -50, w * 12 + Math.sin(t * 3) * 2, -56);
  c.stroke();
  c.fillStyle = "#ff5a45";
  disc(c, w * 12 + Math.sin(t * 3) * 2, -58, 5.5);
  box(-31, -40, 62, 43, 14, "#e8f0ef");
  box(-31, -10, 62, 13, 10, "#c9d5d8");
  box(-24, -33, 48, 29, 9, "#18302c");
  c.strokeStyle = c.fillStyle = "#8df0a8";
  c.lineWidth = 3.4;
  for (const x of [-11, 11]) {
    c.beginPath();
    if (mood === "dizzy") {
      c.moveTo(x - 4, -26); c.lineTo(x + 4, -18); c.moveTo(x + 4, -26); c.lineTo(x - 4, -18);
      c.stroke();
    } else if (mood === "asleep") {
      c.arc(x, -23, 4.5, 0.2, Math.PI - 0.2);
      c.stroke();
    } else if (mood === "panic") disc(c, x, -22, 5.4, 6.4);
    else {
      c.arc(x, -19, 5, Math.PI + 0.15, TAU - 0.15);
      c.stroke();
    }
  }
  c.beginPath();
  if (mood === "panic") disc(c, 0, -10, 4, 3.4);
  else {
    c.arc(0, -13, 4.5, 0.25, Math.PI - 0.25);
    c.stroke();
  }
}
