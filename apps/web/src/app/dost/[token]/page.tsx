import { BRAND } from "@/lib/brand";
import type { Metadata } from "next";
import { DostClient } from "@/components/dost-client";

export const metadata: Metadata = { title: "Dost ka phone hai!", description: `Tumhara dost ${BRAND.plain} mein atak gaya hai. Jaldi ek hatke jawab batao.`, robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ token: string }> }) { return <DostClient token={(await params).token} />; }
