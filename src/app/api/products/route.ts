import { NextResponse } from "next/server";
import { createProduct, listProducts } from "@/lib/product-repository";
import { isAuthorizedRequest } from "@/lib/admin-auth";

export const runtime = "nodejs";

export async function GET() {
  const products = listProducts();
  return NextResponse.json({ products });
}

export async function POST(request: Request) {
  if (!isAuthorizedRequest(request)) {
    return NextResponse.json({ error: "Требуется вход в админку." }, { status: 401 });
  }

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

  const product = createProduct({
    name: body.name.trim(),
    category: body.category.trim(),
    description: body.description.trim(),
    priceRub: Math.round(body.priceRub),
    bestseller: Boolean(body.bestseller),
    imageUrl: body.imageUrl || null
  });

  return NextResponse.json({ product }, { status: 201 });
}
