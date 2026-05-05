import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/admin-api";
import {
  anonymizeOrderPersonalData,
  findOrderById
} from "@/lib/order-repository";
import { logAdminAction } from "@/lib/admin-audit";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireAdminSession(request);
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;
  const order = findOrderById(id);
  if (!order) {
    return NextResponse.json({ error: "Заказ не найден." }, { status: 404 });
  }

  logAdminAction({
    session: auth,
    action: "order.export_personal_data",
    entityType: "order",
    entityId: id
  });

  return NextResponse.json({
    export: {
      orderId: order.id,
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      customerAddress: order.customerAddress,
      customerComment: order.customerComment,
      consentVersion: order.consentVersion,
      consentAt: order.consentAt,
      createdAt: order.createdAt,
      items: order.items,
      history: order.history
    }
  });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireAdminSession(request);
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;
  const order = anonymizeOrderPersonalData(id);
  if (!order) {
    return NextResponse.json({ error: "Заказ не найден." }, { status: 404 });
  }

  logAdminAction({
    session: auth,
    action: "order.erase_personal_data",
    entityType: "order",
    entityId: id
  });

  return NextResponse.json({ order });
}
