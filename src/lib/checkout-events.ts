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
