import { NextResponse } from "next/server";
import { applyWebhookEvent } from "@/lib/payment-repository";
import { verifyWebhookSignature } from "@/lib/payment-provider";
import { logError, logInfo } from "@/lib/observability";

export const runtime = "nodejs";

type WebhookBody = {
  eventId?: string;
  provider?: string;
  providerPaymentId?: string;
  status?: "pending" | "succeeded" | "failed" | "cancelled";
};

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("X-Payment-Signature") || "";
  if (!verifyWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Неверная подпись webhook." }, { status: 401 });
  }

  const body = JSON.parse(rawBody) as WebhookBody;
  if (!body.eventId || !body.provider || !body.providerPaymentId || !body.status) {
    return NextResponse.json({ error: "Невалидный payload webhook." }, { status: 400 });
  }

  try {
    const result = applyWebhookEvent({
      provider: body.provider,
      providerEventId: body.eventId,
      providerPaymentId: body.providerPaymentId,
      status: body.status,
      payloadJson: rawBody
    });
    logInfo({
      event: "payment.webhook.processed",
      provider: body.provider,
      eventId: body.eventId,
      duplicate: result.duplicate,
      status: body.status
    });
    return NextResponse.json({ ok: true, duplicate: result.duplicate });
  } catch (error) {
    logError({
      event: "payment.webhook.error",
      message: error instanceof Error ? error.message : "unknown"
    });
    return NextResponse.json({ error: "Ошибка обработки webhook." }, { status: 400 });
  }
}
