import { NextResponse } from "next/server";
import { findPaymentById } from "@/lib/payment-repository";
import { signWebhookPayload } from "@/lib/payment-provider";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const paymentId = url.searchParams.get("paymentId");
  if (!paymentId) {
    return NextResponse.redirect(new URL("/checkout/success?payment=failed", request.url));
  }

  const payment = findPaymentById(paymentId);
  if (!payment) {
    return NextResponse.redirect(new URL("/checkout/success?payment=failed", request.url));
  }

  const payload = JSON.stringify({
    eventId: `evt-${payment.id}`,
    provider: payment.provider,
    providerPaymentId: payment.providerPaymentId,
    status: "succeeded"
  });
  const signature = signWebhookPayload(payload);
  await fetch(new URL("/api/payments/webhook", request.url), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Payment-Signature": signature
    },
    body: payload
  });

  return NextResponse.redirect(
    new URL(
      `/checkout/success?order=${encodeURIComponent(payment.orderId)}&total=${payment.amountRub}&payment=succeeded`,
      request.url
    )
  );
}
