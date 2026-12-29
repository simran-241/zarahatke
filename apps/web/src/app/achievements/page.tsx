import type { Metadata } from "next";
import { AchievementsScreen } from "@/components/account-screens";

export const metadata: Metadata = { title: "Tamge", description: "Zara Hatke! ke saare achievements." };
export default function Page() { return <AchievementsScreen />; }
