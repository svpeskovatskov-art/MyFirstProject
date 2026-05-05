import { NextResponse } from "next/server";
import {
  deleteProduct,
  setBestseller,
  updateProduct
} from "@/lib/product-repository";
import { requireAdminSession } from "@/lib/admin-api";
import { logAdminAction } from "@/lib/admin-audit";

export const runtime = "nodejs";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireAdminSession(request);
  if (auth instanceof NextResponse) {
    return auth;
  }

  const { id } = await params;
  const body = (await request.json()) as {
    name?: string;
    category?: string;
    description?: string;
    priceRub?: number;
    stockQty?: number;
    bestseller?: boolean;
    imageUrl?: string | null;
  };

  if (
    !body.name ||
    !body.category ||
    !body.description ||
    typeof body.priceRub !== "number" ||
    Number.isNaN(body.priceRub) ||
    typeof body.stockQty !== "number" ||
    !Number.isFinite(body.stockQty)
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
    stockQty: Math.max(Math.floor(body.stockQty), 0),
    bestseller: Boolean(body.bestseller),
    imageUrl: body.imageUrl || null
  });

  if (!product) {
    return NextResponse.json({ error: "Товар не найден." }, { status: 404 });
  }
  logAdminAction({ session: auth, action: "product.update", entityType: "product", entityId: id });

  return NextResponse.json({ product });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireAdminSession(request);
  if (auth instanceof NextResponse) {
    return auth;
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
  logAdminAction({
    session: auth,
    action: "product.toggle_bestseller",
    entityType: "product",
    entityId: id,
    details: { bestseller: body.bestseller }
  });

  return NextResponse.json({ product });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireAdminSession(request);
  if (auth instanceof NextResponse) {
    return auth;
  }

  const { id } = await params;
  const ok = deleteProduct(id);

  if (!ok) {
    return NextResponse.json({ error: "Товар не найден." }, { status: 404 });
  }
  logAdminAction({ session: auth, action: "product.delete", entityType: "product", entityId: id });

  return NextResponse.json({ ok: true });
}
