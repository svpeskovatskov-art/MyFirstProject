import { describe, expect, test } from "vitest";
import { GET as checkoutEventGet, POST as checkoutEventPost } from "@/app/api/analytics/checkout-events/route";

describe("checkout events API", () => {
  test("creates checkout_started event", async () => {
    const response = await checkoutEventPost(
      new Request("http://localhost/api/analytics/checkout-events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventName: "checkout_started",
          sessionId: `sess-${Date.now()}`,
          payload: { itemsCount: 1 }
        })
      })
    );

    expect(response.status).toBe(201);
    const body = (await response.json()) as { ok: boolean };
    expect(body.ok).toBe(true);
  });

  test("rejects invalid event name", async () => {
    const response = await checkoutEventPost(
      new Request("http://localhost/api/analytics/checkout-events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventName: "unknown_event",
          sessionId: `sess-${Date.now()}`
        })
      })
    );

    expect(response.status).toBe(400);
  });

  test("returns daily checkout funnel", async () => {
    const sessionId = `sess-funnel-${Date.now()}`;
    await checkoutEventPost(
      new Request("http://localhost/api/analytics/checkout-events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventName: "checkout_started",
          sessionId
        })
      })
    );
    await checkoutEventPost(
      new Request("http://localhost/api/analytics/checkout-events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventName: "checkout_submitted",
          sessionId
        })
      })
    );
    await checkoutEventPost(
      new Request("http://localhost/api/analytics/checkout-events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventName: "order_created",
          sessionId
        })
      })
    );

    const response = await checkoutEventGet(
      new Request("http://localhost/api/analytics/checkout-events?days=1")
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      days: number;
      funnel: Array<{
        date: string;
        checkoutStarted: number;
        checkoutSubmitted: number;
        orderCreated: number;
      }>;
    };
    expect(body.days).toBe(1);
    expect(body.funnel.length).toBe(1);
    expect(body.funnel[0].checkoutStarted).toBeGreaterThan(0);
    expect(body.funnel[0].checkoutSubmitted).toBeGreaterThan(0);
    expect(body.funnel[0].orderCreated).toBeGreaterThan(0);
  });
});
