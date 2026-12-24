import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  AGENT_SESSION_MS,
  CUSTOMER_SESSION_MS,
  PROVIDER_SESSION_MS,
  getCustomerIdFromToken,
  getProviderIdFromToken,
  verifySessionToken,
} from "@/lib/session-token";

/**
 * Next.js 16 Proxy (formerly `middleware.ts`): runs on the server before a
 * request is completed. It handles the phone landing redirect and the session
 * guards for the staff dashboard, My Account and the partner portal.
 */

const AGENT_COOKIE = "igniterv_session";
const CUSTOMER_COOKIE = "igniterv_customer_session";
const PARTNER_COOKIE = "igniterv_partner_session";

/**
 * Phones are functional-first: the app opens on the marketplace, not the
 * marketing home page. Tablets, desktop and crawlers keep the home page.
 */
const PHONE_UA = /Android.+Mobile|iPhone|iPod|Windows Phone|BlackBerry|Opera Mini|IEMobile/i;
const CRAWLER_UA =
  /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|embedly|whatsapp|telegram|slackbot|discordbot|twitterbot|linkedinbot|pinterest|google-inspectiontool|lighthouse/i;

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/") {
    const ua = request.headers.get("user-agent") ?? "";
    const isPhone =
      request.headers.get("sec-ch-ua-mobile") === "?1" || PHONE_UA.test(ua);
    if (isPhone && !CRAWLER_UA.test(ua)) {
      const target = request.nextUrl.clone();
      target.pathname = "/marketplace";
      return NextResponse.redirect(target, 302);
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/dashboard/login")) {
    return NextResponse.next();
  }

  if (
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/api/dashboard")
  ) {
    const token = request.cookies.get(AGENT_COOKIE)?.value;
    if (!(await verifySessionToken(token, AGENT_SESSION_MS))) {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      const loginUrl = new URL("/dashboard/login", request.url);
      loginUrl.searchParams.set("from", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  if (
    pathname.startsWith("/account") ||
    pathname.startsWith("/garage") ||
    pathname.startsWith("/api/account")
  ) {
    const token = request.cookies.get(CUSTOMER_COOKIE)?.value;
    const valid =
      (await verifySessionToken(token, CUSTOMER_SESSION_MS)) &&
      Boolean(getCustomerIdFromToken(token));
    if (!valid) {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  if (pathname.startsWith("/partner") && pathname !== "/partner/login") {
    const token = request.cookies.get(PARTNER_COOKIE)?.value;
    const valid =
      (await verifySessionToken(token, PROVIDER_SESSION_MS)) &&
      Boolean(getProviderIdFromToken(token));
    if (!valid) {
      const loginUrl = new URL("/partner/login", request.url);
      if (pathname !== "/partner") loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  if (pathname.startsWith("/api/partner/account")) {
    const token = request.cookies.get(PARTNER_COOKIE)?.value;
    const valid =
      (await verifySessionToken(token, PROVIDER_SESSION_MS)) &&
      Boolean(getProviderIdFromToken(token));
    if (!valid) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/dashboard/:path*",
    "/api/dashboard/:path*",
    "/account/:path*",
    "/garage/:path*",
    "/api/account/:path*",
    "/partner/:path*",
    "/api/partner/:path*",
  ],
};
