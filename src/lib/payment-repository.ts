import db from "@/lib/db";
import { randomUUID } from "node:crypto";
import { updateOrderStatus } from "@/lib/order-repository";
import { createOrGetShipmentForOrder } from "@/lib/shipment-repository";

export type PaymentStatus = "pending" | "succeeded" | "failed" | "cancelled";

type PaymentRow = {
  id: string;
  order_id: string;
  provider: string;
  provider_payment_id: string | null;
  amount_rub: number;
  status: PaymentStatus;
  created_at: number;
  updated_at: number;
};

export type Payment = {
  id: string;
  orderId: string;
  provider: string;
  providerPaymentId: string | null;
  amountRub: number;
  status: PaymentStatus;
  createdAt: number;
  updatedAt: number;
};

const toPayment = (row: PaymentRow): Payment => ({
  id: row.id,
  orderId: row.order_id,
  provider: row.provider,
  providerPaymentId: row.provider_payment_id,
  amountRub: row.amount_rub,
  status: row.status,
  createdAt: row.created_at,
  updatedAt: row.updated_at
});

export const createPaymentForOrder = (input: {
  orderId: string;
  amountRub: number;
  provider: string;
}) => {
  const existing = db
    .prepare(
      `
      SELECT id, order_id, provider, provider_payment_id, amount_rub, status, created_at, updated_at
      FROM payments
      WHERE order_id = @orderId AND provider = @provider AND status IN ('pending', 'succeeded')
      ORDER BY created_at DESC
      LIMIT 1
    `
    )
    .get({ orderId: input.orderId, provider: input.provider }) as PaymentRow | undefined;
  if (existing) {
    return toPayment(existing);
  }

  const now = Date.now();
  const id = randomUUID();
  const providerPaymentId = `mock-${randomUUID()}`;
  db.prepare(
    `
    INSERT INTO payments (id, order_id, provider, provider_payment_id, amount_rub, status, raw_metadata, created_at, updated_at)
    VALUES (@id, @orderId, @provider, @providerPaymentId, @amountRub, 'pending', @metadata, @createdAt, @updatedAt)
  `
  ).run({
    id,
    orderId: input.orderId,
    provider: input.provider,
    providerPaymentId,
    amountRub: input.amountRub,
    metadata: JSON.stringify({ createdBy: "checkout" }),
    createdAt: now,
    updatedAt: now
  });

  return findPaymentById(id);
};

export const findPaymentById = (id: string) => {
  const row = db
    .prepare(
      `
      SELECT id, order_id, provider, provider_payment_id, amount_rub, status, created_at, updated_at
      FROM payments WHERE id = ? LIMIT 1
    `
    )
    .get(id) as PaymentRow | undefined;
  return row ? toPayment(row) : null;
};

export const findLatestPaymentByOrderId = (orderId: string) => {
  const row = db
    .prepare(
      `
      SELECT id, order_id, provider, provider_payment_id, amount_rub, status, created_at, updated_at
      FROM payments
      WHERE order_id = ?
      ORDER BY created_at DESC
      LIMIT 1
    `
    )
    .get(orderId) as PaymentRow | undefined;
  return row ? toPayment(row) : null;
};

export const listLatestPaymentsByOrderIds = (orderIds: string[]) => {
  if (orderIds.length === 0) return new Map<string, Payment>();
  const placeholders = orderIds.map(() => "?").join(", ");
  const rows = db
    .prepare(
      `
      SELECT p.id, p.order_id, p.provider, p.provider_payment_id, p.amount_rub, p.status, p.created_at, p.updated_at
      FROM payments p
      INNER JOIN (
        SELECT order_id, MAX(created_at) as max_created_at
        FROM payments
        WHERE order_id IN (${placeholders})
        GROUP BY order_id
      ) latest ON latest.order_id = p.order_id AND latest.max_created_at = p.created_at
    `
    )
    .all(...orderIds) as PaymentRow[];

  return new Map(rows.map((row) => [row.order_id, toPayment(row)]));
};

export const applyWebhookEvent = (input: {
  provider: string;
  providerEventId: string;
  providerPaymentId: string;
  status: PaymentStatus;
  payloadJson: string;
}) => {
  const now = Date.now();
  const canTransition = (from: PaymentStatus, to: PaymentStatus) => {
    if (from === to) return true;
    if (from === "pending") return true;
    if (from === "failed" && to === "cancelled") return true;
    return false;
  };
  const tx = db.transaction(() => {
    const eventInsert = db
      .prepare(
        `
        INSERT OR IGNORE INTO payment_webhook_events (id, provider, provider_event_id, payload_json, created_at)
        VALUES (@id, @provider, @providerEventId, @payloadJson, @createdAt)
      `
      )
      .run({
        id: randomUUID(),
        provider: input.provider,
        providerEventId: input.providerEventId,
        payloadJson: input.payloadJson,
        createdAt: now
      });
    if (eventInsert.changes === 0) {
      return { duplicate: true, payment: null as Payment | null };
    }

    const paymentRow = db
      .prepare(
        `
        SELECT id, order_id, provider, provider_payment_id, amount_rub, status, created_at, updated_at
        FROM payments
        WHERE provider = @provider AND provider_payment_id = @providerPaymentId
        LIMIT 1
      `
      )
      .get({
        provider: input.provider,
        providerPaymentId: input.providerPaymentId
      }) as PaymentRow | undefined;
    if (!paymentRow) {
      throw new Error("Платеж не найден.");
    }
    if (!canTransition(paymentRow.status, input.status)) {
      throw new Error(`Недопустимый переход статуса платежа: ${paymentRow.status} -> ${input.status}`);
    }

    db.prepare(
      `
      UPDATE payments
      SET status = @status, updated_at = @updatedAt
      WHERE id = @id
    `
    ).run({
      id: paymentRow.id,
      status: input.status,
      updatedAt: now
    });

    if (input.status === "succeeded") {
      updateOrderStatus(paymentRow.order_id, "processing");
      const orderAddressRow = db
        .prepare(
          `
          SELECT customer_address
          FROM orders
          WHERE id = ?
          LIMIT 1
        `
        )
        .get(paymentRow.order_id) as { customer_address: string } | undefined;
      if (!orderAddressRow) {
        throw new Error("Заказ для отгрузки не найден.");
      }
      createOrGetShipmentForOrder({
        orderId: paymentRow.order_id,
        customerAddress: orderAddressRow.customer_address
      });
    }

    const updated = findPaymentById(paymentRow.id);
    return { duplicate: false, payment: updated };
  });

  return tx();
};
