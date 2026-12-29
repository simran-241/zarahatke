import type { Metadata } from "next";
import { Suspense } from "react";
import { WelcomeClient } from "@/components/welcome-client";

export const metadata: Metadata = { title: "Swagat hai", robots: { index: false } };
export default function Page() { return <Suspense><WelcomeClient /></Suspense>; }
