import { NextResponse } from "next/server";
import { isAuthorizedRequest } from "@/lib/admin-auth";
import { updateOrderStatus } from "@/lib/order-repository";

export const runtime = "nodejs";

type PatchBody = {
  status?: string;
};

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAuthorizedRequest(request)) {
    return NextResponse.json({ error: "Требуется вход в админку." }, { status: 401 });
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
    return NextResponse.json({ order });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Не удалось обновить заказ.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
