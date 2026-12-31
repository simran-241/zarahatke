import type { NextConfig } from "next";
import path from "node:path";

const api = (process.env.API_URL ?? "http://127.0.0.1:8000").replace(/\/+$/, "");
if (process.env.VERCEL) {
  const origin = new URL(api);
  if (origin.protocol !== "https:" || origin.origin !== api || (process.env.API_PROXY_SECRET?.length ?? 0) < 32) {
    throw new Error("Configure an HTTPS API_URL origin and a strong API_PROXY_SECRET");
  }
}

const config: NextConfig = {
  turbopack: { root: path.join(__dirname, "../..") },
  poweredByHeader: false,
  devIndicators: false,
  agentRules: false,
  allowedDevOrigins: ["127.0.0.1"],
  // Same-origin API: the session cookie stays first-party.
  rewrites: async () => [{ source: "/api/:path*", destination: `${api}/api/:path*` }],
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    },
    { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
  ],
};

export default config;
