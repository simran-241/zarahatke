import { BRAND } from "@/lib/brand";
import type { Metadata } from "next";
import { AchievementsScreen } from "@/components/account-screens";

export const metadata: Metadata = { title: "Tamge", description: `${BRAND.name} ke saare achievements.` };
export default function Page() { return <AchievementsScreen />; }
