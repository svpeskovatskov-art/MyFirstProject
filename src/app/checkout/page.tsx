"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addToCart, CartItem, clearCart, readCart, updateCartQuantity } from "@/lib/cart-storage";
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
type FieldErrors = Partial<Record<"name" | "phone" | "address" | "consent", string>>;

const initialForm: CheckoutForm = {
  name: "",
  phone: "",
  address: "",
  comment: "",
  consentAccepted: false
};

const CHECKOUT_PROFILE_KEY = "aurora_checkout_profile_v1";
const CHECKOUT_SESSION_KEY = "aurora_checkout_session_v1";

const trackCheckoutEvent = async (payload: {
  eventName: "checkout_started" | "checkout_submitted" | "order_created";
  sessionId: string;
  idempotencyKey?: string;
  orderId?: string;
  payload?: Record<string, unknown>;
}) => {
  try {
    await fetch("/api/analytics/checkout-events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
  } catch {
    // analytics should not break checkout flow
  }
};

export default function CheckoutPage() {
  const router = useRouter();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [products, setProducts] = useState<CheckoutProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<CheckoutOrder | null>(null);
  const [checkoutSessionId, setCheckoutSessionId] = useState<string>("");
  const [startedEventSent, setStartedEventSent] = useState(false);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);
  const addressInputRef = useRef<HTMLTextAreaElement | null>(null);
  const consentInputRef = useRef<HTMLInputElement | null>(null);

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

    try {
      const rawProfile = window.localStorage.getItem(CHECKOUT_PROFILE_KEY);
      if (rawProfile) {
        const profile = JSON.parse(rawProfile) as Partial<CheckoutForm>;
        setForm((prev) => ({
          ...prev,
          name: typeof profile.name === "string" ? profile.name : prev.name,
          phone: typeof profile.phone === "string" ? profile.phone : prev.phone,
          address: typeof profile.address === "string" ? profile.address : prev.address,
          comment: typeof profile.comment === "string" ? profile.comment : prev.comment
        }));
      }
    } catch {
      // ignore malformed local profile
    }

    try {
      let sessionId = window.sessionStorage.getItem(CHECKOUT_SESSION_KEY) || "";
      if (!sessionId) {
        sessionId = crypto.randomUUID();
        window.sessionStorage.setItem(CHECKOUT_SESSION_KEY, sessionId);
      }
      setCheckoutSessionId(sessionId);
    } catch {
      setCheckoutSessionId(crypto.randomUUID());
    }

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

  const recommendations = useMemo(() => {
    const cartIds = new Set(viewItems.map((item) => item.product.id));
    return products
      .filter((product) => !cartIds.has(product.id) && (product.stockQty || 0) > 0)
      .sort((a, b) => a.priceRub - b.priceRub)
      .slice(0, 3);
  }, [products, viewItems]);

  useEffect(() => {
    if (startedEventSent || !checkoutSessionId || viewItems.length === 0) return;
    setStartedEventSent(true);
    void trackCheckoutEvent({
      eventName: "checkout_started",
      sessionId: checkoutSessionId,
      payload: { itemsCount: viewItems.length }
    });
  }, [checkoutSessionId, viewItems.length, startedEventSent]);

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
    setFieldErrors({});
    setCreatedOrder(null);

    const nextFieldErrors: FieldErrors = {};
    if (!form.name.trim()) {
      nextFieldErrors.name = "Укажи имя получателя.";
    }

    if (!form.phone.trim()) {
      nextFieldErrors.phone = "Укажи телефон для связи.";
    }

    if (form.phone.trim() && !isPhoneValid) {
      nextFieldErrors.phone = "Проверь телефон: нужен номер в формате +7 (999) 123-45-67.";
    }

    if (!form.address.trim()) {
      nextFieldErrors.address = "Укажи адрес доставки.";
    }

    if (!form.consentAccepted) {
      nextFieldErrors.consent = "Подтвердите согласие на обработку персональных данных.";
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setError("Проверьте отмеченные поля формы.");
      if (nextFieldErrors.name) {
        nameInputRef.current?.focus();
      } else if (nextFieldErrors.phone) {
        phoneInputRef.current?.focus();
      } else if (nextFieldErrors.address) {
        addressInputRef.current?.focus();
      } else if (nextFieldErrors.consent) {
        consentInputRef.current?.focus();
      }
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

    setIsSubmitting(true);
    try {
      const idempotencyKey = crypto.randomUUID();
      if (checkoutSessionId) {
        await trackCheckoutEvent({
          eventName: "checkout_submitted",
          sessionId: checkoutSessionId,
          idempotencyKey,
          payload: {
            itemsCount: viewItems.length,
            totalRub
          }
        });
      }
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
      if (checkoutSessionId) {
        await trackCheckoutEvent({
          eventName: "order_created",
          sessionId: checkoutSessionId,
          idempotencyKey,
          orderId: data.order.id,
          payload: {
            totalRub: data.order.totalRub
          }
        });
      }
      window.localStorage.setItem(
        CHECKOUT_PROFILE_KEY,
        JSON.stringify({
          name: form.name.trim(),
          phone: form.phone.trim(),
          address: form.address.trim(),
          comment: form.comment.trim()
        })
      );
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
      <ol className="checkoutSteps" aria-label="Шаги оформления заказа">
        <li className="checkoutStep checkoutStepDone">1. Контакты</li>
        <li className="checkoutStep checkoutStepActive">2. Доставка</li>
        <li className="checkoutStep">3. Подтверждение</li>
      </ol>

      {isLoading ? <p>Загружаем корзину...</p> : null}
      {error ? (
        <p className="errorText" role="alert" aria-live="assertive">
          {error}
        </p>
      ) : null}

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
                    aria-label={`Уменьшить количество товара ${product.name}`}
                    onClick={() => updateCartQuantity(product.id, quantity - 1)}
                  >
                    -
                  </button>
                  <span>{quantity}</span>
                  <button
                    className="button ghost"
                    type="button"
                    aria-label={`Увеличить количество товара ${product.name}`}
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
          {recommendations.length > 0 ? (
            <details className="checkoutUpsell">
              <summary>Добавить к заказу (необязательно)</summary>
              <h3>Добавьте к образу</h3>
              <p>Небольшое дополнение к заказу часто покупают вместе.</p>
              <div className="orderItemsList">
                {recommendations.map((product) => (
                  <p key={product.id}>
                    {product.name} — {formatRub(product.priceRub)}{" "}
                    <button
                      className="button ghost"
                      type="button"
                      onClick={() => addToCart(product.id, 1)}
                    >
                      Добавить
                    </button>
                  </p>
                ))}
              </div>
            </details>
          ) : null}
        </section>

        <section className="card">
          <h2>Данные для доставки</h2>
          <p className="fieldHint">Мы сохраним данные доставки для быстрого повторного оформления.</p>
          {createdOrder ? (
            <p className="successText" aria-live="polite">
              Заказ <strong>{createdOrder.orderNumber}</strong> создан на сумму{" "}
              <strong>{formatRub(createdOrder.totalRub)}</strong>.
            </p>
          ) : null}
          <form className="adminForm" onSubmit={onCheckout}>
            <label className="field">
              <span className="fieldLabel">Имя получателя</span>
              <input
                ref={nameInputRef}
                id="checkout-name"
                autoComplete="name"
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={fieldErrors.name ? "checkout-name-error" : undefined}
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              />
              {fieldErrors.name ? (
                <span id="checkout-name-error" className="errorText">
                  {fieldErrors.name}
                </span>
              ) : null}
            </label>
            <label className="field">
              <span className="fieldLabel">Телефон</span>
              <input
                ref={phoneInputRef}
                id="checkout-phone"
                autoComplete="tel"
                inputMode="tel"
                aria-invalid={Boolean(fieldErrors.phone)}
                aria-describedby={fieldErrors.phone ? "checkout-phone-error" : "checkout-phone-hint"}
                value={form.phone}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, phone: formatPhone(e.target.value) }))
                }
              />
              <span id="checkout-phone-hint" className="fieldHint">
                Формат: +7 (999) 123-45-67
              </span>
              {fieldErrors.phone ? (
                <span id="checkout-phone-error" className="errorText">
                  {fieldErrors.phone}
                </span>
              ) : null}
            </label>
            <label className="field">
              <span className="fieldLabel">Адрес доставки</span>
              <textarea
                ref={addressInputRef}
                id="checkout-address"
                autoComplete="street-address"
                aria-invalid={Boolean(fieldErrors.address)}
                aria-describedby={fieldErrors.address ? "checkout-address-error" : undefined}
                value={form.address}
                onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
              />
              {fieldErrors.address ? (
                <span id="checkout-address-error" className="errorText">
                  {fieldErrors.address}
                </span>
              ) : null}
            </label>
            <label className="field">
              <span className="fieldLabel">Комментарий (опционально)</span>
              <textarea
                autoComplete="off"
                value={form.comment}
                onChange={(e) => setForm((prev) => ({ ...prev, comment: e.target.value }))}
              />
            </label>
            <label className={`consentRow ${fieldErrors.consent ? "consentRowError" : ""}`}>
              <input
                ref={consentInputRef}
                type="checkbox"
                aria-invalid={Boolean(fieldErrors.consent)}
                aria-describedby={fieldErrors.consent ? "checkout-consent-error" : undefined}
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
            {fieldErrors.consent ? (
              <p id="checkout-consent-error" className="errorText">
                {fieldErrors.consent}
              </p>
            ) : null}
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
