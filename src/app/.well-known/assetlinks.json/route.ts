import { NextResponse } from "next/server";

// Digital Asset Links for the Android Trusted Web Activity (TWA) wrapper.
// Configure these two env vars on the production host, then rebuild nothing —
// this route reads them at request time:
//   ANDROID_PACKAGE_NAME=ug.co.igniterv.app
//   ANDROID_CERT_SHA256=<Play App Signing SHA-256>,<optional upload key SHA-256>
export const dynamic = "force-dynamic";

export function GET() {
  const packageName = process.env.ANDROID_PACKAGE_NAME;
  const fingerprints = (process.env.ANDROID_CERT_SHA256 ?? "")
    .split(",")
    .map((f) => f.trim().toUpperCase())
    .filter(Boolean);

  const body =
    packageName && fingerprints.length > 0
      ? [
          {
            relation: ["delegate_permission/common.handle_all_urls"],
            target: {
              namespace: "android_app",
              package_name: packageName,
              sha256_cert_fingerprints: fingerprints,
            },
          },
        ]
      : [];

  return NextResponse.json(body, {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=300",
    },
  });
}
