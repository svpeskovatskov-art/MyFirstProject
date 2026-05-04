"use client";

const CART_STORAGE_KEY = "aurora_cart_v1";

export type CartItem = {
  productId: string;
  quantity: number;
};

const isValidCartItem = (value: unknown): value is CartItem => {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<CartItem>;
  return (
    typeof item.productId === "string" &&
    item.productId.length > 0 &&
    typeof item.quantity === "number" &&
    Number.isInteger(item.quantity) &&
    item.quantity > 0
  );
};

export const readCart = (): CartItem[] => {
  if (typeof window === "undefined") return [];

  const raw = window.localStorage.getItem(CART_STORAGE_KEY);
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidCartItem).map((item) => ({
      productId: item.productId,
      quantity: Math.min(item.quantity, 99)
    }));
  } catch {
    return [];
  }
};

export const writeCart = (items: CartItem[]) => {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event("cart-updated"));
};

export const addToCart = (productId: string, quantity = 1) => {
  const items = readCart();
  const existing = items.find((item) => item.productId === productId);
  if (existing) {
    existing.quantity = Math.min(existing.quantity + quantity, 99);
    writeCart(items);
    return;
  }

  writeCart([...items, { productId, quantity: Math.min(Math.max(quantity, 1), 99) }]);
};

export const updateCartQuantity = (productId: string, quantity: number) => {
  const items = readCart();
  if (quantity <= 0) {
    writeCart(items.filter((item) => item.productId !== productId));
    return;
  }

  writeCart(
    items.map((item) =>
      item.productId === productId
        ? { ...item, quantity: Math.min(Math.max(quantity, 1), 99) }
        : item
    )
  );
};

export const clearCart = () => {
  writeCart([]);
};
