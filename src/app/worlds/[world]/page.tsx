import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { World } from "@/components/world";
import { WORLDS, worldById } from "@/content/worlds";

type Props = { params: Promise<{ world: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => WORLDS.map((w) => ({ world: w.id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const w = worldById((await params).world);
  return w ? { title: w.name, description: w.line } : {};
}

export default async function Page({ params }: Props) {
  const info = worldById((await params).world);
  if (!info) notFound();
  return <World info={info} />;
}
