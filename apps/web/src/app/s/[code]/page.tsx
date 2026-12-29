import { BRAND } from "@/lib/brand";
import type { Metadata } from "next";
import { TicketCard } from "@/components/ticket-card";
import { LinkBtn } from "@/components/ui";
import { points, showNo } from "@/lib/format";
import { fetchScorecard } from "@/lib/server-api";

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const card = await fetchScorecard((await params).code);
  if (!card) return { title: "Scorecard", robots: { index: false } };
  const title = `${card.name} ne ${points(card.score)} points banaye`;
  const description = `${BRAND.name} #${showNo(card.number)}: ${card.rank.name}. ${BRAND.challenge}`;
  return { title, description, robots: { index: false }, openGraph: { title, description, images: ["/og.png"] } };
}

export default async function Page({ params }: Props) {
  const card = await fetchScorecard((await params).code);
  return (
    <div className="rays min-h-[80dvh] px-4 py-10" style={{ ["--ray-a" as string]: "#ffcf48", ["--ray-b" as string]: "#ffc227" }}>
      <div className="mx-auto max-w-lg">
        {card ? <>
          <h1 className="poster mb-6 text-center text-5xl text-ink">{card.name} ne chunauti di hai!</h1>
          <TicketCard card={card} />
        </> : <h1 className="poster text-center text-6xl text-ink">Yeh ticket phat gaya</h1>}
        <LinkBtn href="/play" big className="mt-9 w-full">Tum khel ke dikhao</LinkBtn>
      </div>
    </div>
  );
}
