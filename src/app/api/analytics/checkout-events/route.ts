import { NextResponse } from "next/server";
import { createCheckoutEvent, isCheckoutEventName, listDailyCheckoutFunnel } from "@/lib/checkout-events";
import { logError, logInfo } from "@/lib/observability";

export const runtime = "nodejs";

type Body = {
  eventName?: string;
  sessionId?: string;
  idempotencyKey?: string;
  orderId?: string;
  payload?: Record<string, unknown>;
};

const sanitize = (value: string | undefined) => (value || "").trim();

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Body;
    const eventName = sanitize(body.eventName);
    const sessionId = sanitize(body.sessionId);

    if (!eventName || !sessionId || !isCheckoutEventName(eventName)) {
      return NextResponse.json({ error: "Невалидные данные события checkout." }, { status: 400 });
    }

    createCheckoutEvent({
      eventName,
      sessionId,
      idempotencyKey: sanitize(body.idempotencyKey),
      orderId: sanitize(body.orderId),
      payload: body.payload || {}
    });
    logInfo({
      event: "analytics.checkout_event.created",
      eventName,
      hasOrderId: Boolean(body.orderId)
    });
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    logError({
      event: "analytics.checkout_event.error",
      message: error instanceof Error ? error.message : "unknown"
    });
    return NextResponse.json({ error: "Не удалось записать событие checkout." }, { status: 400 });
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawDays = Number(searchParams.get("days") || 14);
  if (!Number.isFinite(rawDays) || rawDays <= 0) {
    return NextResponse.json({ error: "Параметр days должен быть числом больше 0." }, { status: 400 });
  }

  const days = Math.min(Math.floor(rawDays), 90);
  const funnel = listDailyCheckoutFunnel(days);
  return NextResponse.json({ days, funnel });
}
