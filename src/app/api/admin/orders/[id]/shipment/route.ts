import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/admin-api";
import { findOrderById } from "@/lib/order-repository";
import {
  createOrGetShipmentForOrder,
  ShipmentStatus,
  syncShipmentStatus,
  updateShipmentStatus
} from "@/lib/shipment-repository";
import { logAdminAction } from "@/lib/admin-audit";
import { logError, logInfo } from "@/lib/observability";

export const runtime = "nodejs";

type PatchBody = {
  status?: ShipmentStatus;
  action?: "sync";
};

const SHIPMENT_STATUSES: ShipmentStatus[] = [
  "pending",
  "created",
  "in_transit",
  "delivered",
  "failed",
  "cancelled"
];

const isShipmentStatus = (value: string): value is ShipmentStatus => SHIPMENT_STATUSES.includes(value as ShipmentStatus);

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireAdminSession(request);
  if (auth instanceof NextResponse) {
    return auth;
  }

  const { id } = await params;
  const body = (await request.json()) as PatchBody;
  const order = findOrderById(id);
  if (!order) {
    return NextResponse.json({ error: "Заказ не найден." }, { status: 404 });
  }

  try {
    if (body.action === "sync") {
      const shipment = syncShipmentStatus(id);
      logAdminAction({
        session: auth,
        action: "shipment.sync",
        entityType: "order",
        entityId: id,
        details: { status: shipment?.status || null }
      });
      logInfo({
        event: "admin.shipment.sync",
        adminUserId: auth.userId,
        orderId: id,
        status: shipment?.status || null
      });
      return NextResponse.json({ order: findOrderById(id) });
    }

    if (body.status && typeof body.status === "string") {
      if (!isShipmentStatus(body.status)) {
        return NextResponse.json({ error: "Невалидный статус доставки." }, { status: 400 });
      }
      updateShipmentStatus(id, body.status);
      logAdminAction({
        session: auth,
        action: "shipment.update_status",
        entityType: "order",
        entityId: id,
        details: { status: body.status }
      });
      logInfo({
        event: "admin.shipment.update_status",
        adminUserId: auth.userId,
        orderId: id,
        status: body.status
      });
      return NextResponse.json({ order: findOrderById(id) });
    }

    if (!order.shipment) {
      createOrGetShipmentForOrder({ orderId: id, customerAddress: order.customerAddress });
      logAdminAction({
        session: auth,
        action: "shipment.create_manual",
        entityType: "order",
        entityId: id
      });
      logInfo({
        event: "admin.shipment.create_manual",
        adminUserId: auth.userId,
        orderId: id
      });
      return NextResponse.json({ order: findOrderById(id) }, { status: 201 });
    }

    return NextResponse.json({ error: "Не передано действие для доставки." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Не удалось обновить доставку.";
    logError({
      event: "admin.shipment.error",
      adminUserId: auth.userId,
      orderId: id,
      message
    });
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
