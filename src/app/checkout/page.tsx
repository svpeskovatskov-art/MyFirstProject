"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CartItem, clearCart, readCart, updateCartQuantity } from "@/lib/cart-storage";
import { Product, formatRub } from "@/lib/products";

type CheckoutProduct = Product;

type CheckoutOrder = {
  id: string;
  orderNumber: string;
  totalRub: number;
};

type CheckoutForm = {
  name: string;
  phone: string;
  address: string;
  comment: string;
};

const initialForm: CheckoutForm = {
  name: "",
  phone: "",
  address: "",
  comment: ""
};

export default function CheckoutPage() {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [products, setProducts] = useState<CheckoutProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<CheckoutOrder | null>(null);

  useEffect(() => {
    const sync = () => setCart(readCart());
    sync();
    window.addEventListener("cart-updated", sync);
    window.addEventListener("storage", sync);

    const loadProducts = async () => {
      try {
        const response = await fetch("/api/products", { cache: "no-store" });
        if (!response.ok) {
          throw new Error("Не удалось загрузить товары.");
        }
        const data = (await response.json()) as { products: CheckoutProduct[] };
        setProducts(data.products);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Ошибка загрузки.");
      } finally {
        setIsLoading(false);
      }
    };

    void loadProducts();

    return () => {
      window.removeEventListener("cart-updated", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const viewItems = useMemo(() => {
    const productMap = new Map(products.map((product) => [product.id, product]));
    return cart
      .map((item) => ({
        quantity: item.quantity,
        product: productMap.get(item.productId)
      }))
      .filter((item): item is { quantity: number; product: CheckoutProduct } => Boolean(item.product));
  }, [cart, products]);

  const totalRub = useMemo(
    () => viewItems.reduce((sum, item) => sum + item.product.priceRub * item.quantity, 0),
    [viewItems]
  );

  const onCheckout = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setCreatedOrder(null);

    if (!form.name.trim()) {
      setError("Укажи имя получателя.");
      return;
    }

    if (!form.phone.trim()) {
      setError("Укажи телефон для связи.");
      return;
    }

    if (!form.address.trim()) {
      setError("Укажи адрес доставки.");
      return;
    }

    if (viewItems.length === 0) {
      setError("Корзина пустая. Добавь товары, чтобы оформить заказ.");
      return;
    }

    setIsSubmitting(true);
    try {
      const idempotencyKey = crypto.randomUUID();
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey
        },
        body: JSON.stringify({
          customer: form,
          items: viewItems.map((item) => ({
            productId: item.product.id,
            quantity: item.quantity
          }))
        })
      });

      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        throw new Error(data.error || "Не удалось оформить заказ.");
      }

      const data = (await response.json()) as { order: CheckoutOrder };
      setCreatedOrder(data.order);
      clearCart();
      setForm(initialForm);
      setCart([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка оформления заказа.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="page container section">
      <div className="checkoutTop">
        <h1>Корзина и оформление заказа</h1>
        <Link className="button ghost" href="/">
          На главную
        </Link>
      </div>

      {isLoading ? <p>Загружаем корзину...</p> : null}
      {error ? <p className="errorText">{error}</p> : null}

      <div className="checkoutLayout">
        <section className="card">
          <h2>Ваши товары</h2>
          {viewItems.length === 0 ? (
            <div className="emptyState">
              <p>Корзина пустая. Добавьте украшения из каталога.</p>
              <Link className="button primary" href="/#catalog">
                Вернуться в каталог
              </Link>
            </div>
          ) : null}
          <div className="checkoutItems">
            {viewItems.map(({ product, quantity }) => (
              <article key={product.id} className="checkoutItem">
                <div>
                  <h3>{product.name}</h3>
                  <p className="cardTag">{product.category}</p>
                  <p>{formatRub(product.priceRub)} за шт.</p>
                </div>
                <div className="checkoutQty">
                  <button
                    className="button ghost"
                    type="button"
                    onClick={() => updateCartQuantity(product.id, quantity - 1)}
                  >
                    -
                  </button>
                  <span>{quantity}</span>
                  <button
                    className="button ghost"
                    type="button"
                    onClick={() => updateCartQuantity(product.id, quantity + 1)}
                  >
                    +
                  </button>
                </div>
                <p className="price">{formatRub(product.priceRub * quantity)}</p>
              </article>
            ))}
          </div>
          <div className="checkoutSummary">
            <p>
              Позиций: <strong>{viewItems.length}</strong>
            </p>
            <p>
              Итого к оплате: <strong>{formatRub(totalRub)}</strong>
            </p>
          </div>
        </section>

        <section className="card">
          <h2>Данные для доставки</h2>
          {createdOrder ? (
            <p className="successText">
              Заказ <strong>{createdOrder.orderNumber}</strong> создан на сумму{" "}
              <strong>{formatRub(createdOrder.totalRub)}</strong>.
            </p>
          ) : null}
          <form className="adminForm" onSubmit={onCheckout}>
            <label className="field">
              <span className="fieldLabel">Имя получателя</span>
              <input
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              />
            </label>
            <label className="field">
              <span className="fieldLabel">Телефон</span>
              <input
                value={form.phone}
                onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
              />
            </label>
            <label className="field">
              <span className="fieldLabel">Адрес доставки</span>
              <textarea
                value={form.address}
                onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
              />
            </label>
            <label className="field">
              <span className="fieldLabel">Комментарий (опционально)</span>
              <textarea
                value={form.comment}
                onChange={(e) => setForm((prev) => ({ ...prev, comment: e.target.value }))}
              />
            </label>
            <button className="button primary" type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Оформляем..." : "Оформить заказ"}
            </button>
          </form>
          <div className="checkoutInfo">
            <h3>Что будет дальше</h3>
            <p>После оформления мы свяжемся с вами для подтверждения деталей доставки.</p>
            <p>Номер заказа и итоговая сумма сохранятся в админке магазина.</p>
          </div>
        </section>
      </div>
    </main>
  );
}
