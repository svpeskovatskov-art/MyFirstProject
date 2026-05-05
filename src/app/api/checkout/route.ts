import { NextResponse } from "next/server";
import { createOrder, findOrderByIdempotencyKey } from "@/lib/order-repository";
import { createPaymentForOrder } from "@/lib/payment-repository";
import { PAYMENT_PROVIDER } from "@/lib/payment-provider";
import { logError, logInfo } from "@/lib/observability";

export const runtime = "nodejs";

type CheckoutBody = {
  items?: Array<{ productId?: string; quantity?: number }>;
  consent?: {
    accepted?: boolean;
  };
  customer?: {
    name?: string;
    phone?: string;
    address?: string;
    comment?: string;
  };
};

const sanitize = (value: string | undefined) => (value || "").trim();

export async function POST(request: Request) {
  const idempotencyKey = sanitize(request.headers.get("Idempotency-Key") || undefined);
  if (idempotencyKey) {
    const existing = findOrderByIdempotencyKey(idempotencyKey);
    if (existing) {
      return NextResponse.json({ order: existing, idempotent: true });
    }
  }

  const body = (await request.json()) as CheckoutBody;
  const customer = body.customer;
  const items = body.items || [];
  const consentAccepted = body.consent?.accepted === true;

  if (!customer || !Array.isArray(items)) {
    return NextResponse.json({ error: "Невалидный формат checkout-запроса." }, { status: 400 });
  }

  const name = sanitize(customer.name);
  const phone = sanitize(customer.phone);
  const address = sanitize(customer.address);
  const comment = sanitize(customer.comment);

  if (!name || !phone || !address) {
    return NextResponse.json(
      { error: "Заполни имя, телефон и адрес доставки." },
      { status: 400 }
    );
  }

  const normalizedItems = items
    .filter((item) => item && typeof item.productId === "string")
    .map((item) => ({
      productId: sanitize(item.productId),
      quantity:
        typeof item.quantity === "number" && Number.isFinite(item.quantity)
          ? Math.floor(item.quantity)
          : 0
    }))
    .filter((item) => item.productId.length > 0 && item.quantity > 0);

  if (normalizedItems.length === 0) {
    return NextResponse.json({ error: "Корзина пуста." }, { status: 400 });
  }

  if (!consentAccepted) {
    return NextResponse.json(
      { error: "Требуется согласие на обработку персональных данных." },
      { status: 400 }
    );
  }

  try {
    const order = createOrder({
      customer: { name, phone, address, comment: comment || null },
      items: normalizedItems,
      idempotencyKey: idempotencyKey || null,
      consent: {
        version: "pdn-consent-v1",
        acceptedAt: Date.now()
      }
    });
    const payment = createPaymentForOrder({
      orderId: order.id,
      amountRub: order.totalRub,
      provider: PAYMENT_PROVIDER
    });
    const paymentUrl = `/api/payments/mock/redirect?paymentId=${encodeURIComponent(payment?.id || "")}`;
    logInfo({
      event: "payment.create",
      orderId: order.id,
      paymentId: payment?.id || null,
      amountRub: order.totalRub
    });
    return NextResponse.json({ order, paymentUrl }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Не удалось оформить заказ.";
    logError({
      event: "checkout.error",
      message,
      hasIdempotencyKey: Boolean(idempotencyKey)
    });
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
