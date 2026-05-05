import db from "@/lib/db";
import { randomUUID } from "node:crypto";

export const SHIPMENT_PROVIDER = "mock-shipping";

export type ShipmentStatus =
  | "pending"
  | "created"
  | "in_transit"
  | "delivered"
  | "failed"
  | "cancelled";

type ShipmentRow = {
  id: string;
  order_id: string;
  provider: string;
  provider_shipment_id: string | null;
  tracking_no: string | null;
  status: ShipmentStatus;
  metadata_json: string | null;
  created_at: number;
  updated_at: number;
};

export type Shipment = {
  id: string;
  orderId: string;
  provider: string;
  providerShipmentId: string | null;
  trackingNo: string | null;
  status: ShipmentStatus;
  metadataJson: string | null;
  createdAt: number;
  updatedAt: number;
};

const toShipment = (row: ShipmentRow): Shipment => ({
  id: row.id,
  orderId: row.order_id,
  provider: row.provider,
  providerShipmentId: row.provider_shipment_id,
  trackingNo: row.tracking_no,
  status: row.status,
  metadataJson: row.metadata_json,
  createdAt: row.created_at,
  updatedAt: row.updated_at
});

const TRANSITIONS: Record<ShipmentStatus, ShipmentStatus[]> = {
  pending: ["created", "failed", "cancelled"],
  created: ["in_transit", "failed", "cancelled"],
  in_transit: ["delivered", "failed", "cancelled"],
  delivered: [],
  failed: ["cancelled"],
  cancelled: []
};

const isTransitionAllowed = (from: ShipmentStatus, to: ShipmentStatus) => {
  if (from === to) return true;
  return TRANSITIONS[from].includes(to);
};

export const findShipmentByOrderId = (orderId: string) => {
  const row = db
    .prepare(
      `
      SELECT id, order_id, provider, provider_shipment_id, tracking_no, status, metadata_json, created_at, updated_at
      FROM shipments
      WHERE order_id = ?
      ORDER BY created_at DESC
      LIMIT 1
    `
    )
    .get(orderId) as ShipmentRow | undefined;

  return row ? toShipment(row) : null;
};

export const createOrGetShipmentForOrder = (input: {
  orderId: string;
  provider?: string;
  customerAddress: string;
}) => {
  const provider = input.provider || SHIPMENT_PROVIDER;
  const existing = db
    .prepare(
      `
      SELECT id, order_id, provider, provider_shipment_id, tracking_no, status, metadata_json, created_at, updated_at
      FROM shipments
      WHERE order_id = @orderId AND provider = @provider
      LIMIT 1
    `
    )
    .get({ orderId: input.orderId, provider }) as ShipmentRow | undefined;
  if (existing) {
    return toShipment(existing);
  }

  const now = Date.now();
  const id = randomUUID();
  const providerShipmentId = `ship-${randomUUID()}`;
  const trackingNo = `TRK-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

  db.prepare(
    `
      INSERT INTO shipments
        (id, order_id, provider, provider_shipment_id, tracking_no, status, metadata_json, created_at, updated_at)
      VALUES
        (@id, @orderId, @provider, @providerShipmentId, @trackingNo, 'created', @metadataJson, @createdAt, @updatedAt)
    `
  ).run({
    id,
    orderId: input.orderId,
    provider,
    providerShipmentId,
    trackingNo,
    metadataJson: JSON.stringify({
      createdBy: "payment_webhook",
      addressHint: input.customerAddress.slice(0, 80)
    }),
    createdAt: now,
    updatedAt: now
  });

  return findShipmentByOrderId(input.orderId);
};

export const updateShipmentStatus = (orderId: string, status: ShipmentStatus) => {
  const current = findShipmentByOrderId(orderId);
  if (!current) {
    throw new Error("Отгрузка не найдена.");
  }
  if (!isTransitionAllowed(current.status, status)) {
    throw new Error(`Недопустимый переход статуса доставки: ${current.status} -> ${status}`);
  }

  db.prepare(
    `
      UPDATE shipments
      SET status = @status, updated_at = @updatedAt
      WHERE id = @id
    `
  ).run({
    id: current.id,
    status,
    updatedAt: Date.now()
  });

  return findShipmentByOrderId(orderId);
};

export const syncShipmentStatus = (orderId: string) => {
  const current = findShipmentByOrderId(orderId);
  if (!current) {
    throw new Error("Отгрузка не найдена.");
  }

  const nextByCurrent: Record<ShipmentStatus, ShipmentStatus> = {
    pending: "created",
    created: "in_transit",
    in_transit: "delivered",
    delivered: "delivered",
    failed: "cancelled",
    cancelled: "cancelled"
  };

  return updateShipmentStatus(orderId, nextByCurrent[current.status]);
};
