"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { readCart } from "@/lib/cart-storage";

const getCartCount = () =>
  readCart().reduce((sum, item) => {
    return sum + item.quantity;
  }, 0);

export default function CartLink() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const sync = () => setCount(getCartCount());
    sync();
    window.addEventListener("cart-updated", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("cart-updated", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return (
    <Link className="button ghost cartLink" href="/checkout">
      Корзина ({count})
    </Link>
  );
}
