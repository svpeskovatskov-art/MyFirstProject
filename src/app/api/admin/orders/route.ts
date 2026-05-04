import { NextResponse } from "next/server";
import { isAuthorizedRequest } from "@/lib/admin-auth";
import { listOrders } from "@/lib/order-repository";

export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!isAuthorizedRequest(request)) {
    return NextResponse.json({ error: "Требуется вход в админку." }, { status: 401 });
  }

  const orders = listOrders(100);
  return NextResponse.json({ orders });
}
