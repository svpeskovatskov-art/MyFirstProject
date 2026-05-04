import { NextResponse } from "next/server";
import { createOrder, findOrderByIdempotencyKey } from "@/lib/order-repository";

export const runtime = "nodejs";

type CheckoutBody = {
  items?: Array<{ productId?: string; quantity?: number }>;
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

  try {
    const order = createOrder({
      customer: { name, phone, address, comment: comment || null },
      items: normalizedItems,
      idempotencyKey: idempotencyKey || null
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Не удалось оформить заказ.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
