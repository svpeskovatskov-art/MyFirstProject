import { describe, expect, test } from "vitest";
import { POST as checkoutPost } from "@/app/api/checkout/route";
import { POST as paymentWebhookPost } from "@/app/api/payments/webhook/route";
import { signWebhookPayload } from "@/lib/payment-provider";
import { findPaymentById } from "@/lib/payment-repository";
import { ensureTestProduct } from "./helpers";

describe("payment webhook idempotency", () => {
  test("marks duplicate webhook event as duplicate", async () => {
    const productId = ensureTestProduct(20).id;
    expect(productId).toBeTruthy();

    const checkoutResponse = await checkoutPost(
      new Request("http://localhost/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": `vitest-webhook-${Date.now()}`
        },
        body: JSON.stringify({
          customer: {
            name: "Webhook Idempotency",
            phone: "+7 (999) 333-33-33",
            address: "Test",
            comment: ""
          },
          items: [{ productId, quantity: 1 }],
          consent: { accepted: true }
        })
      })
    );
    expect(checkoutResponse.status).toBe(201);
    const checkoutBody = (await checkoutResponse.json()) as { paymentUrl?: string };
    const paymentId = new URL(checkoutBody.paymentUrl || "", "http://localhost").searchParams.get(
      "paymentId"
    );
    expect(paymentId).toBeTruthy();

    const payment = findPaymentById(paymentId || "");
    expect(payment?.providerPaymentId).toBeTruthy();

    const payload = JSON.stringify({
      eventId: `evt-vitest-${Date.now()}`,
      provider: payment?.provider,
      providerPaymentId: payment?.providerPaymentId,
      status: "succeeded"
    });
    const signature = signWebhookPayload(payload);

    const first = await paymentWebhookPost(
      new Request("http://localhost/api/payments/webhook", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Payment-Signature": signature
        },
        body: payload
      })
    );
    const second = await paymentWebhookPost(
      new Request("http://localhost/api/payments/webhook", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Payment-Signature": signature
        },
        body: payload
      })
    );

    const firstBody = (await first.json()) as { duplicate?: boolean };
    const secondBody = (await second.json()) as { duplicate?: boolean };
    expect(first.status).toBe(200);
    expect(firstBody.duplicate).toBe(false);
    expect(second.status).toBe(200);
    expect(secondBody.duplicate).toBe(true);
  });

  test("rejects invalid payment status transition", async () => {
    const productId = ensureTestProduct(20).id;
    expect(productId).toBeTruthy();

    const checkoutResponse = await checkoutPost(
      new Request("http://localhost/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": `vitest-webhook-transition-${Date.now()}`
        },
        body: JSON.stringify({
          customer: {
            name: "Webhook Transition",
            phone: "+7 (999) 666-66-66",
            address: "Test",
            comment: ""
          },
          items: [{ productId, quantity: 1 }],
          consent: { accepted: true }
        })
      })
    );
    expect(checkoutResponse.status).toBe(201);
    const checkoutBody = (await checkoutResponse.json()) as { paymentUrl?: string };
    const paymentId = new URL(checkoutBody.paymentUrl || "", "http://localhost").searchParams.get(
      "paymentId"
    );
    const payment = findPaymentById(paymentId || "");

    const succeededPayload = JSON.stringify({
      eventId: `evt-transition-succeeded-${Date.now()}`,
      provider: payment?.provider,
      providerPaymentId: payment?.providerPaymentId,
      status: "succeeded"
    });
    const succeededSignature = signWebhookPayload(succeededPayload);
    const succeededResponse = await paymentWebhookPost(
      new Request("http://localhost/api/payments/webhook", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Payment-Signature": succeededSignature
        },
        body: succeededPayload
      })
    );
    expect(succeededResponse.status).toBe(200);

    const failedPayload = JSON.stringify({
      eventId: `evt-transition-failed-${Date.now()}`,
      provider: payment?.provider,
      providerPaymentId: payment?.providerPaymentId,
      status: "failed"
    });
    const failedSignature = signWebhookPayload(failedPayload);
    const failedResponse = await paymentWebhookPost(
      new Request("http://localhost/api/payments/webhook", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Payment-Signature": failedSignature
        },
        body: failedPayload
      })
    );
    expect(failedResponse.status).toBe(400);
  });
});
