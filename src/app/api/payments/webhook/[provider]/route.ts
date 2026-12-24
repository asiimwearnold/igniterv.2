import { NextResponse } from "next/server";
import { getProvider } from "@/lib/payments";
import type { WebhookEvent } from "@/lib/payments";
import { applyPaymentEvent } from "@/lib/payments-service";

/**
 * Provider callback endpoint: /api/payments/webhook/stripe
 *
 * The raw request body is read as text so the provider adapter can verify the
 * signature; nothing is trusted before `verifyWebhook` returns an event.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ provider: string }> },
) {
  const { provider: providerId } = await params;
  const provider = getProvider(providerId);
  if (!provider) {
    return NextResponse.json({ error: "Unknown payment provider" }, { status: 404 });
  }

  const rawBody = await request.text();
  let event: WebhookEvent | null = null;
  try {
    event = await provider.verifyWebhook(rawBody, request.headers);
  } catch (err) {
    console.error(`[payments] ${provider.id} webhook verification failed:`, err);
  }
  if (!event) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    await applyPaymentEvent(event);
  } catch (err) {
    // Ask the provider to retry: our state transition must not be lost.
    console.error(`[payments] Failed to apply ${provider.id} event:`, err);
    return NextResponse.json({ error: "Could not apply event" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
