"use client";

import { useState } from "react";
import { addToCart } from "@/lib/cart-storage";

type Props = {
  productId: string;
};

export default function AddToCartButton({ productId }: Props) {
  const [added, setAdded] = useState(false);

  return (
    <button
      className="button primary"
      type="button"
      onClick={() => {
        addToCart(productId, 1);
        setAdded(true);
        window.setTimeout(() => setAdded(false), 1200);
      }}
    >
      {added ? "Добавлено" : "В корзину"}
    </button>
  );
}
