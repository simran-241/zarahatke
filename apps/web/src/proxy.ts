import { NextRequest, NextResponse } from "next/server";

// These are upstream request headers, never browser response headers.
export function proxy(request: NextRequest) {
  const secret = process.env.API_PROXY_SECRET;
  if (!secret) {
    if (process.env.VERCEL) return new NextResponse(null, { status: 503 });
    return NextResponse.next();
  }
  const headers = new Headers(request.headers);
  headers.set("x-zara-origin", secret);
  headers.set("x-zara-client", process.env.VERCEL
    ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() || "unknown"
    : "local");
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: "/api/:path*" };
