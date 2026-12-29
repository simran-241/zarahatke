import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: "Zara Hatke!", short_name: "Zara Hatke!", description: "India ka rarity trivia game. Roz 10 naye sawaal.",
    start_url: "/", scope: "/", display: "standalone", orientation: "portrait", background_color: "#fff5dc", theme_color: "#bba0ff", lang: "hi-Latn", categories: ["games", "trivia"],
    icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
    shortcuts: [{ name: "Aaj Ka Hatke", url: "/play" }],
  };
}
