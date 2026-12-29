import type { Metadata } from "next";
import { ModeWall } from "@/components/modes";
import { PageHead } from "@/components/ui";

export const metadata: Metadata = { title: "Khel chuno", description: "Zara Hatke! ke saare game modes." };
export default function Page() {
  return <><PageHead title="Kaunsa show?" hindi="आज के शो" tone="bg-lime" /><div className="mx-auto max-w-5xl px-5 py-10"><ModeWall /></div></>;
}
