import type { Metadata } from "next";
import { SettingsScreen } from "@/components/account-screens";

export const metadata: Metadata = { title: "Settings", description: "Awaaz, animation, theme aur bhasha." };
export default function Page() { return <SettingsScreen />; }
