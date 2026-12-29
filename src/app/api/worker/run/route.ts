import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { isJobName, listJobs, runDueJobs, runJob } from "@/platform/jobs";

/**
 * Worker entrypoint (skeleton, docs/v3.0-architecture-review.md §2.3).
 *
 * The app has no in-process scheduler: a separate process (cron, a container
 * sidecar, `npm run worker`) asks this route to run the due jobs. The route is
 * disabled unless WORKER_SECRET is set, so an unconfigured deployment exposes
 * nothing, and it never returns job internals without the secret.
 */
function checkSecret(request: Request): "ok" | "not_configured" | "forbidden" {
  const secret = process.env.WORKER_SECRET;
  if (!secret) return "not_configured";
  const given = request.headers.get("x-worker-secret") ?? "";
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  if (a.length !== b.length) return "forbidden";
  return timingSafeEqual(a, b) ? "ok" : "forbidden";
}

function denied(state: "not_configured" | "forbidden"): NextResponse {
  return state === "not_configured"
    ? NextResponse.json({ error: "Not found" }, { status: 404 })
    : NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

export async function GET(request: Request) {
  const state = checkSecret(request);
  if (state !== "ok") return denied(state);
  return NextResponse.json({ jobs: listJobs() });
}

export async function POST(request: Request) {
  const state = checkSecret(request);
  if (state !== "ok") return denied(state);

  const body = (await request.json().catch(() => ({}))) as { job?: unknown };
  if (body.job !== undefined) {
    if (typeof body.job !== "string" || !isJobName(body.job)) {
      return NextResponse.json({ error: "Unknown job" }, { status: 400 });
    }
    const ran = await runJob(body.job);
    return NextResponse.json({ ran: [ran] });
  }

  const ran = await runDueJobs();
  return NextResponse.json({ ran });
}
