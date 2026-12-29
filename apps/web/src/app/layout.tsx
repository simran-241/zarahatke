import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Noto_Sans_Devanagari, Space_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import { Shell } from "@/components/shell";
import { BOOT_SCRIPT } from "@/lib/settings-boot";
import "./globals.css";

const bricolage = Bricolage_Grotesque({ subsets: ["latin"], axes: ["wdth", "opsz"], variable: "--font-bricolage", display: "swap" });
const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-grotesk", display: "swap" });
const deva = Noto_Sans_Devanagari({ subsets: ["devanagari"], variable: "--font-deva", display: "swap" });

const description = "India ka rarity trivia game. Sabse alag sahi jawab do, zyada points kamao. 10 sawaal, 30 second, roz ek naya show.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: "Zara Hatke! | Sahi toh sab sochte hain, tum zara hatke socho", template: "%s | Zara Hatke!" },
  description,
  applicationName: "Zara Hatke!",
  keywords: ["Indian trivia", "daily quiz", "Bollywood quiz", "cricket quiz", "Hinglish game", "rarity trivia"],
  alternates: { canonical: "./" },
  openGraph: { type: "website", siteName: "Zara Hatke!", locale: "en_IN", title: "Zara Hatke!", description, images: [{ url: "/og.png", width: 1200, height: 630, alt: "Zara Hatke! ka host Dabba Ji, ek purana TV" }] },
  twitter: { card: "summary_large_image", title: "Zara Hatke!", description, images: ["/og.png"] },
  appleWebApp: { capable: true, title: "Zara Hatke!", statusBarStyle: "black-translucent" },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }], apple: "/icon-180.png" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width", initialScale: 1, viewportFit: "cover", interactiveWidget: "resizes-content",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#fff5dc" }, { media: "(prefers-color-scheme: dark)", color: "#21172b" }],
};

const structured = {
  "@context": "https://schema.org", "@type": "WebApplication", name: "Zara Hatke!", description,
  applicationCategory: "GameApplication", operatingSystem: "Any", inLanguage: ["hi-Latn", "en-IN", "hi"],
  offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="hi-Latn" suppressHydrationWarning className={`${bricolage.variable} ${grotesk.variable} ${deva.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured) }} />
      </head>
      <body className="grain"><Shell>{children}</Shell></body>
    </html>
  );
}
