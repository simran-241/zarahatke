import type { Metadata } from "next";
import { StatsScreen } from "@/components/account-screens";

export const metadata: Metadata = { title: "Hisaab kitaab", description: "Tumhare shows, rarity aur categories ka hisaab." };
export default function Page() { return <StatsScreen />; }
