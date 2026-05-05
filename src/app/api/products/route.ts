import { NextResponse } from "next/server";
import { createProduct, listProducts } from "@/lib/product-repository";
import { requireAdminSession } from "@/lib/admin-api";
import { logAdminAction } from "@/lib/admin-audit";

export const runtime = "nodejs";

export async function GET() {
  const products = listProducts();
  return NextResponse.json({ products });
}

export async function POST(request: Request) {
  const auth = requireAdminSession(request);
  if (auth instanceof NextResponse) {
    return auth;
  }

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

  const product = createProduct({
    name: body.name.trim(),
    category: body.category.trim(),
    description: body.description.trim(),
    priceRub: Math.round(body.priceRub),
    stockQty: Math.max(Math.floor(body.stockQty), 0),
    bestseller: Boolean(body.bestseller),
    imageUrl: body.imageUrl || null
  });
  logAdminAction({
    session: auth,
    action: "product.create",
    entityType: "product",
    entityId: product.id
  });

  return NextResponse.json({ product }, { status: 201 });
}
