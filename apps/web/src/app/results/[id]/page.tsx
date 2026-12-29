import type { Metadata } from "next";
import { ResultsClient } from "@/components/results-client";

export const metadata: Metadata = { title: "Result", robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ResultsClient id={(await params).id} />;
}
