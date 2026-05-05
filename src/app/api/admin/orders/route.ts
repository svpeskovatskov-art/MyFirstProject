import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/admin-api";
import { listOrders } from "@/lib/order-repository";
import { logAdminAction } from "@/lib/admin-audit";
import { logInfo } from "@/lib/observability";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const auth = requireAdminSession(request);
  if (auth instanceof NextResponse) {
    return auth;
  }

  logAdminAction({ session: auth, action: "order.list", entityType: "order" });
  const orders = listOrders(100);
  logInfo({
    event: "admin.orders.list",
    adminUserId: auth.userId,
    count: orders.length
  });
  return NextResponse.json({ orders });
}
