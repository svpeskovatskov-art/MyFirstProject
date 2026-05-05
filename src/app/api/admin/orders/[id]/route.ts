import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/admin-api";
import { updateOrderStatus } from "@/lib/order-repository";
import { logAdminAction } from "@/lib/admin-audit";
import { logError, logInfo } from "@/lib/observability";

export const runtime = "nodejs";

type PatchBody = {
  status?: string;
};

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireAdminSession(request);
  if (auth instanceof NextResponse) {
    return auth;
  }

  const { id } = await params;
  const body = (await request.json()) as PatchBody;
  if (!body.status || typeof body.status !== "string") {
    return NextResponse.json({ error: "Невалидный статус заказа." }, { status: 400 });
  }

  try {
    const order = updateOrderStatus(id, body.status);
    if (!order) {
      return NextResponse.json({ error: "Заказ не найден." }, { status: 404 });
    }
    logAdminAction({
      session: auth,
      action: "order.update_status",
      entityType: "order",
      entityId: id,
      details: { status: body.status }
    });
    logInfo({
      event: "admin.order.update_status",
      adminUserId: auth.userId,
      orderId: id,
      status: body.status
    });
    return NextResponse.json({ order });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Не удалось обновить заказ.";
    logError({
      event: "admin.order.update_status.error",
      adminUserId: auth.userId,
      orderId: id,
      message
    });
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
