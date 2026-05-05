import { describe, expect, test } from "vitest";
import { GET as listOrdersGet } from "@/app/api/admin/orders/route";
import { POST as adminLoginPost } from "@/app/api/admin/login/route";

describe("admin auth + guard", () => {
  test("rejects admin orders for anonymous request", async () => {
    const response = await listOrdersGet(new Request("http://localhost/api/admin/orders"));
    expect(response.status).toBe(401);
  });

  test("allows admin orders with authenticated session cookie", async () => {
    const password = process.env.ADMIN_PASSWORD || "admin123";
    const loginResponse = await adminLoginPost(
      new Request("http://localhost/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: "owner", password })
      })
    );
    expect(loginResponse.status).toBe(200);
    const setCookie = loginResponse.headers.get("set-cookie");
    expect(setCookie).toBeTruthy();

    const ordersResponse = await listOrdersGet(
      new Request("http://localhost/api/admin/orders", {
        headers: { cookie: setCookie || "" }
      })
    );
    expect(ordersResponse.status).toBe(200);
    const body = (await ordersResponse.json()) as { orders?: unknown[] };
    expect(Array.isArray(body.orders)).toBe(true);
  });
});
