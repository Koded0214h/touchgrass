import type { Metadata } from "next";
import { Picker } from "@/components/picker";

export const metadata: Metadata = { title: "Pick your grass" };

export default function Page() {
  return <Picker />;
}
