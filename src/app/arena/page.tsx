import type { Metadata } from "next";
import { Arena } from "@/components/arena";

export const metadata: Metadata = {
  title: "The arena",
  description: "Your AI hit its limit. Now it’s hitting the others. Pick a side and throw sheep.",
};

export default function Page() {
  return <Arena />;
}
