"use client";
import { Trouble } from "@/components/ui";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) { return <Trouble message="Projector atak gaya." retry={reset} />; }
