import { describe, expect, test } from "vitest";
import { POST as checkoutPost } from "@/app/api/checkout/route";
import { ensureTestProduct } from "./helpers";

const buildCheckoutRequest = (payload: unknown, idempotencyKey?: string) =>
  new Request("http://localhost/api/checkout", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {})
    },
    body: JSON.stringify(payload)
  });

describe("checkout API", () => {
  test("rejects checkout without consent", async () => {
    const productId = ensureTestProduct(20).id;
    expect(productId).toBeTruthy();

    const request = buildCheckoutRequest({
      customer: {
        name: "No Consent",
        phone: "+7 (999) 111-11-11",
        address: "Test address",
        comment: ""
      },
      items: [{ productId, quantity: 1 }],
      consent: { accepted: false }
    });

    const response = await checkoutPost(request);
    const body = (await response.json()) as { error?: string };
    expect(response.status).toBe(400);
    expect(body.error).toContain("согласие");
  });

  test("creates order and payment when consent is accepted", async () => {
    const productId = ensureTestProduct(20).id;
    expect(productId).toBeTruthy();

    const request = buildCheckoutRequest(
      {
        customer: {
          name: "Checkout Smoke",
          phone: "+7 (999) 222-22-22",
          address: "Test address",
          comment: "integration test"
        },
        items: [{ productId, quantity: 1 }],
        consent: { accepted: true }
      },
      `vitest-checkout-${Date.now()}`
    );

    const response = await checkoutPost(request);
    const body = (await response.json()) as {
      order?: { id: string; orderNumber: string; totalRub: number };
      paymentUrl?: string;
    };
    expect(response.status).toBe(201);
    expect(body.order?.id).toBeTruthy();
    expect(body.order?.orderNumber).toMatch(/^AH-/);
    expect(body.paymentUrl).toContain("/api/payments/mock/redirect");
  });

  test("handles duplicated product lines in checkout payload", async () => {
    const productId = ensureTestProduct(20).id;
    expect(productId).toBeTruthy();

    const request = buildCheckoutRequest(
      {
        customer: {
          name: "Duplicate Lines",
          phone: "+7 (999) 555-55-55",
          address: "Test address",
          comment: ""
        },
        items: [
          { productId, quantity: 1 },
          { productId, quantity: 1 }
        ],
        consent: { accepted: true }
      },
      `vitest-dup-lines-${Date.now()}`
    );

    const response = await checkoutPost(request);
    expect(response.status).toBe(201);
    const body = (await response.json()) as { order?: { items?: Array<{ productId: string; quantity: number }> } };
    const lines = body.order?.items || [];
    expect(lines.length).toBe(1);
    expect(lines[0]?.quantity).toBe(2);
  });
});
