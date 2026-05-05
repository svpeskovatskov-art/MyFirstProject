import { describe, expect, test } from "vitest";
import { POST as checkoutEventPost } from "@/app/api/analytics/checkout-events/route";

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
});
