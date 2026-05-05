"use client";

import { useState } from "react";
import { addToCart } from "@/lib/cart-storage";

type Props = {
  productId: string;
  disabled?: boolean;
};

export default function AddToCartButton({ productId, disabled = false }: Props) {
  const [added, setAdded] = useState(false);

  return (
    <button
      className="button primary"
      type="button"
      disabled={disabled}
      onClick={() => {
        if (disabled) return;
        addToCart(productId, 1);
        setAdded(true);
        window.setTimeout(() => setAdded(false), 1200);
      }}
    >
      {disabled ? "Нет в наличии" : added ? "Добавлено" : "В корзину"}
    </button>
  );
}
