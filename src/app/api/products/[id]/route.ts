import { NextResponse } from "next/server";
import {
  deleteProduct,
  setBestseller,
  updateProduct
} from "@/lib/product-repository";
import { isAuthorizedRequest } from "@/lib/admin-auth";

export const runtime = "nodejs";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAuthorizedRequest(request)) {
    return NextResponse.json({ error: "Требуется вход в админку." }, { status: 401 });
  }

  const { id } = await params;
  const body = (await request.json()) as {
    name?: string;
    category?: string;
    description?: string;
    priceRub?: number;
    bestseller?: boolean;
    imageUrl?: string | null;
  };

  if (
    !body.name ||
    !body.category ||
    !body.description ||
    typeof body.priceRub !== "number" ||
    Number.isNaN(body.priceRub)
  ) {
    return NextResponse.json(
      { error: "Невалидные данные товара." },
      { status: 400 }
    );
  }

  const product = updateProduct(id, {
    name: body.name.trim(),
    category: body.category.trim(),
    description: body.description.trim(),
    priceRub: Math.round(body.priceRub),
    bestseller: Boolean(body.bestseller),
    imageUrl: body.imageUrl || null
  });

  if (!product) {
    return NextResponse.json({ error: "Товар не найден." }, { status: 404 });
  }

  return NextResponse.json({ product });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAuthorizedRequest(request)) {
    return NextResponse.json({ error: "Требуется вход в админку." }, { status: 401 });
  }

  const { id } = await params;
  const body = (await request.json()) as { bestseller?: boolean };
  if (typeof body.bestseller !== "boolean") {
    return NextResponse.json({ error: "Невалидный флаг bestseller." }, { status: 400 });
  }

  const product = setBestseller(id, body.bestseller);
  if (!product) {
    return NextResponse.json({ error: "Товар не найден." }, { status: 404 });
  }

  return NextResponse.json({ product });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAuthorizedRequest(request)) {
    return NextResponse.json({ error: "Требуется вход в админку." }, { status: 401 });
  }

  const { id } = await params;
  const ok = deleteProduct(id);

  if (!ok) {
    return NextResponse.json({ error: "Товар не найден." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
