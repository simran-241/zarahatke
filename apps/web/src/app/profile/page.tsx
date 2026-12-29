import type { Metadata } from "next";
import { ProfileScreen } from "@/components/account-screens";

export const metadata: Metadata = { title: "Profile", description: "Tumhara khiladi card." };
export default function Page() { return <ProfileScreen />; }
