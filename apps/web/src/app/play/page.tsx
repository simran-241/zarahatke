import type { Metadata } from "next";
import { GameClient } from "@/components/game/game-client";

export const metadata: Metadata = { title: "Aaj Ka Hatke", description: "Aaj ke 10 sawaal. Sabse hatke jawab do.", robots: { index: false } };
export default function Page() { return <GameClient />; }
