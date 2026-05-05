"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  consentAccepted: boolean;
};

const initialForm: CheckoutForm = {
  name: "",
  phone: "",
  address: "",
  comment: "",
  consentAccepted: false
};

export default function CheckoutPage() {
  const router = useRouter();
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

  const formatPhone = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 11);
    if (digits.length === 0) return "";
    const normalized = digits.startsWith("7")
      ? digits
      : digits.startsWith("8")
        ? `7${digits.slice(1)}`
        : `7${digits}`;

    const d = normalized.slice(1);
    let result = "+7";
    if (d.length > 0) result += ` (${d.slice(0, 3)}`;
    if (d.length >= 3) result += ")";
    if (d.length > 3) result += ` ${d.slice(3, 6)}`;
    if (d.length > 6) result += `-${d.slice(6, 8)}`;
    if (d.length > 8) result += `-${d.slice(8, 10)}`;
    return result;
  };

  const normalizedPhoneDigits = form.phone.replace(/\D/g, "");
  const isPhoneValid =
    normalizedPhoneDigits.length === 11 &&
    (normalizedPhoneDigits.startsWith("7") || normalizedPhoneDigits.startsWith("8"));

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

    if (!isPhoneValid) {
      setError("Проверь телефон: нужен номер в формате +7 (999) 123-45-67.");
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
    const insufficientItem = viewItems.find((item) => item.quantity > (item.product.stockQty || 0));
    if (insufficientItem) {
      setError(
        `Товар «${insufficientItem.product.name}» доступен в количестве ${insufficientItem.product.stockQty || 0} шт.`
      );
      return;
    }

    if (!form.consentAccepted) {
      setError("Подтвердите согласие на обработку персональных данных.");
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
          })),
          consent: {
            accepted: form.consentAccepted
          }
        })
      });

      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        throw new Error(data.error || "Не удалось оформить заказ.");
      }

      const data = (await response.json()) as { order: CheckoutOrder; paymentUrl?: string };
      setCreatedOrder(data.order);
      clearCart();
      setForm(initialForm);
      setCart([]);
      if (data.paymentUrl) {
        window.location.href = data.paymentUrl;
      } else {
        router.push(
          `/checkout/success?order=${encodeURIComponent(data.order.orderNumber)}&total=${data.order.totalRub}`
        );
      }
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
                    disabled={quantity >= (product.stockQty || 0)}
                    onClick={() => updateCartQuantity(product.id, quantity + 1)}
                  >
                    +
                  </button>
                </div>
                <p className="price">{formatRub(product.priceRub * quantity)}</p>
                {(product.stockQty || 0) < quantity ? (
                  <p className="errorText">
                    Остаток уменьшился: доступно {product.stockQty || 0} шт. Скорректируйте корзину.
                  </p>
                ) : null}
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
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, phone: formatPhone(e.target.value) }))
                }
              />
              <span className="fieldHint">Формат: +7 (999) 123-45-67</span>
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
            <label className="consentRow">
              <input
                type="checkbox"
                checked={form.consentAccepted}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, consentAccepted: e.target.checked }))
                }
              />
              <span>
                Я согласен на обработку персональных данных в соответствии с{" "}
                <Link className="linkAccent" href="/privacy-policy">
                  Политикой конфиденциальности
                </Link>{" "}
                и{" "}
                <Link className="linkAccent" href="/personal-data-consent">
                  Согласием на обработку ПДн
                </Link>
                .
              </span>
            </label>
            <button
              className="button primary"
              type="submit"
              disabled={isSubmitting || !form.consentAccepted}
            >
              {isSubmitting ? "Оформляем..." : "Оформить заказ"}
            </button>
          </form>
          <div className="checkoutInfo">
            <h3>Что будет дальше</h3>
            <p>После оформления мы свяжемся с вами для подтверждения деталей доставки.</p>
            <p>Номер заказа и итоговая сумма сохранятся в админке магазина.</p>
            <p>
              Хотите продолжить покупки?{" "}
              <Link className="linkAccent" href="/#catalog">
                Вернуться в каталог
              </Link>
              .
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
