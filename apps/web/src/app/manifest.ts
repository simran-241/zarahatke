import { BRAND } from "@/lib/brand";
import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: BRAND.name, short_name: BRAND.name, description: BRAND.shortDescription,
    start_url: "/", scope: "/", display: "standalone", orientation: "portrait", background_color: "#fff5dc", theme_color: "#bba0ff", lang: "hi-Latn", categories: ["games", "trivia"],
    icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
    shortcuts: [{ name: "Aaj Ka Hatke", url: "/play" }],
  };
}
