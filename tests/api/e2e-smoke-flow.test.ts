import { describe, expect, test } from "vitest";
import { POST as checkoutPost } from "@/app/api/checkout/route";
import { POST as adminLoginPost } from "@/app/api/admin/login/route";
import { GET as listOrdersGet } from "@/app/api/admin/orders/route";
import { POST as paymentWebhookPost } from "@/app/api/payments/webhook/route";
import { signWebhookPayload } from "@/lib/payment-provider";
import { findPaymentById } from "@/lib/payment-repository";
import { ensureTestProduct } from "./helpers";

describe("e2e smoke (order -> payment -> admin status)", () => {
  test("updates order/payment status end-to-end", async () => {
    const productId = ensureTestProduct(20).id;
    expect(productId).toBeTruthy();

    const checkoutResponse = await checkoutPost(
      new Request("http://localhost/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": `vitest-e2e-${Date.now()}`
        },
        body: JSON.stringify({
          customer: {
            name: "E2E Smoke",
            phone: "+7 (999) 444-44-44",
            address: "Test address",
            comment: "e2e"
          },
          items: [{ productId, quantity: 1 }],
          consent: { accepted: true }
        })
      })
    );
    expect(checkoutResponse.status).toBe(201);
    const checkoutBody = (await checkoutResponse.json()) as {
      order?: { id: string };
      paymentUrl?: string;
    };
    const orderId = checkoutBody.order?.id;
    const paymentId = new URL(checkoutBody.paymentUrl || "", "http://localhost").searchParams.get(
      "paymentId"
    );
    expect(orderId).toBeTruthy();
    expect(paymentId).toBeTruthy();

    const payment = findPaymentById(paymentId || "");
    const payload = JSON.stringify({
      eventId: `evt-e2e-${Date.now()}`,
      provider: payment?.provider,
      providerPaymentId: payment?.providerPaymentId,
      status: "succeeded"
    });
    const signature = signWebhookPayload(payload);
    const webhookResponse = await paymentWebhookPost(
      new Request("http://localhost/api/payments/webhook", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Payment-Signature": signature
        },
        body: payload
      })
    );
    expect(webhookResponse.status).toBe(200);

    const loginResponse = await adminLoginPost(
      new Request("http://localhost/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: "owner",
          password: process.env.ADMIN_PASSWORD || "admin123"
        })
      })
    );
    expect(loginResponse.status).toBe(200);
    const cookie = loginResponse.headers.get("set-cookie") || "";

    const ordersResponse = await listOrdersGet(
      new Request("http://localhost/api/admin/orders", {
        headers: { cookie }
      })
    );
    expect(ordersResponse.status).toBe(200);
    const ordersBody = (await ordersResponse.json()) as {
      orders: Array<{
        id: string;
        status: string;
        paymentStatus: string | null;
        shipment: { status: string; trackingNo: string | null } | null;
      }>;
    };
    const created = ordersBody.orders.find((order) => order.id === orderId);
    expect(created).toBeTruthy();
    expect(created?.status).toBe("processing");
    expect(created?.paymentStatus).toBe("succeeded");
    expect(created?.shipment?.status).toBe("created");
    expect(created?.shipment?.trackingNo).toBeTruthy();
  });
});
