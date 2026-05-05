import db from "@/lib/db";
import { randomUUID } from "node:crypto";

export type CheckoutEventName = "checkout_started" | "checkout_submitted" | "order_created";

type CreateCheckoutEventInput = {
  eventName: CheckoutEventName;
  sessionId: string;
  idempotencyKey?: string | null;
  orderId?: string | null;
  payload?: Record<string, unknown>;
};

export type DailyCheckoutFunnel = {
  date: string;
  checkoutStarted: number;
  checkoutSubmitted: number;
  orderCreated: number;
  startedToSubmittedRate: number;
  submittedToOrderRate: number;
  startedToOrderRate: number;
};

const EVENT_NAMES: CheckoutEventName[] = ["checkout_started", "checkout_submitted", "order_created"];

export const isCheckoutEventName = (value: string): value is CheckoutEventName => {
  return EVENT_NAMES.includes(value as CheckoutEventName);
};

export const createCheckoutEvent = (input: CreateCheckoutEventInput) => {
  db.prepare(
    `
    INSERT INTO checkout_events
      (id, event_name, session_id, idempotency_key, order_id, payload_json, created_at)
    VALUES
      (@id, @eventName, @sessionId, @idempotencyKey, @orderId, @payloadJson, @createdAt)
  `
  ).run({
    id: randomUUID(),
    eventName: input.eventName,
    sessionId: input.sessionId,
    idempotencyKey: input.idempotencyKey || null,
    orderId: input.orderId || null,
    payloadJson: JSON.stringify(input.payload || {}),
    createdAt: Date.now()
  });
};

const toUtcDateKey = (value: Date) => value.toISOString().slice(0, 10);

export const listDailyCheckoutFunnel = (days: number) => {
  const safeDays = Math.min(Math.max(Math.floor(days), 1), 90);
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - (safeDays - 1));
  const cutoffMs = start.getTime();

  const rows = db
    .prepare(
      `
      SELECT
        strftime('%Y-%m-%d', created_at / 1000, 'unixepoch') as date_key,
        event_name,
        COUNT(*) as count
      FROM checkout_events
      WHERE created_at >= @cutoffMs
      GROUP BY date_key, event_name
      ORDER BY date_key ASC
    `
    )
    .all({ cutoffMs }) as Array<{ date_key: string; event_name: CheckoutEventName; count: number }>;

  const countsByDate = new Map<
    string,
    { checkoutStarted: number; checkoutSubmitted: number; orderCreated: number }
  >();
  for (const row of rows) {
    const current = countsByDate.get(row.date_key) || {
      checkoutStarted: 0,
      checkoutSubmitted: 0,
      orderCreated: 0
    };
    if (row.event_name === "checkout_started") current.checkoutStarted = row.count;
    if (row.event_name === "checkout_submitted") current.checkoutSubmitted = row.count;
    if (row.event_name === "order_created") current.orderCreated = row.count;
    countsByDate.set(row.date_key, current);
  }

  const result: DailyCheckoutFunnel[] = [];
  for (let i = 0; i < safeDays; i += 1) {
    const day = new Date(start);
    day.setUTCDate(start.getUTCDate() + i);
    const date = toUtcDateKey(day);
    const counts = countsByDate.get(date) || {
      checkoutStarted: 0,
      checkoutSubmitted: 0,
      orderCreated: 0
    };
    const startedToSubmittedRate =
      counts.checkoutStarted > 0 ? counts.checkoutSubmitted / counts.checkoutStarted : 0;
    const submittedToOrderRate =
      counts.checkoutSubmitted > 0 ? counts.orderCreated / counts.checkoutSubmitted : 0;
    const startedToOrderRate = counts.checkoutStarted > 0 ? counts.orderCreated / counts.checkoutStarted : 0;

    result.push({
      date,
      checkoutStarted: counts.checkoutStarted,
      checkoutSubmitted: counts.checkoutSubmitted,
      orderCreated: counts.orderCreated,
      startedToSubmittedRate: Number(startedToSubmittedRate.toFixed(4)),
      submittedToOrderRate: Number(submittedToOrderRate.toFixed(4)),
      startedToOrderRate: Number(startedToOrderRate.toFixed(4))
    });
  }

  return result;
};
