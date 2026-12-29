import type { Metadata } from "next";
import { LeaderboardScreen } from "@/components/account-screens";

export const metadata: Metadata = { title: "Sitare", description: "Aaj, is hafte aur sadabahar ke top khiladi." };
export default function Page() { return <LeaderboardScreen />; }
