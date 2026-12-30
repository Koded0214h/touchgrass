import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Grass not found" };

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-content-center justify-items-start gap-4 bg-[#cdb98c] px-[8vw] text-forest">
      <h1 className="text-[clamp(2.6rem,9vw,7rem)] leading-none">404: Grass not found</h1>
      <p className="text-xl">Just dirt here. There’s plenty of green where you came from.</p>
      <Link href="/" className="btn-cta mt-2">
        Back to the meadow
      </Link>
    </main>
  );
}
