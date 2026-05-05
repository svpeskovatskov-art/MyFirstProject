import { createHmac, timingSafeEqual } from "node:crypto";

export const PAYMENT_PROVIDER = "mockpay";

const getWebhookSecret = () => process.env.PAYMENT_WEBHOOK_SECRET || "dev-mockpay-secret";

export const signWebhookPayload = (payload: string) =>
  createHmac("sha256", getWebhookSecret()).update(payload).digest("hex");

export const verifyWebhookSignature = (payload: string, signature: string) => {
  const expected = signWebhookPayload(payload);
  const providedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (providedBuffer.length !== expectedBuffer.length) return false;
  return timingSafeEqual(providedBuffer, expectedBuffer);
};
