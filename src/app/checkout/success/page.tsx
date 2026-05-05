import Link from "next/link";
import { listProducts } from "@/lib/product-repository";
import { formatRub } from "@/lib/products";

type Props = {
  searchParams: Promise<{ order?: string; total?: string; payment?: string }>;
};

export default async function CheckoutSuccessPage({ searchParams }: Props) {
  const params = await searchParams;
  const orderNumber = params.order || "AH-UNKNOWN";
  const totalRub = Number(params.total || 0);
  const paymentStatus = params.payment || "pending";
  const recommendations = listProducts()
    .filter((product) => (product.stockQty || 0) > 0)
    .sort((a, b) => a.priceRub - b.priceRub)
    .slice(0, 3);

  return (
    <main className="page container section">
      <section className="card successCard">
        <p className="badge">Спасибо за заказ</p>
        <h1>Заказ оформлен</h1>
        <p>
          Номер заказа: <strong>{orderNumber}</strong>
        </p>
        <p>
          Сумма: <strong>{formatRub(totalRub)}</strong>
        </p>
        <p>
          Статус оплаты:{" "}
          <strong>
            {paymentStatus === "succeeded"
              ? "успешно"
              : paymentStatus === "failed"
                ? "ошибка"
                : "ожидание"}
          </strong>
        </p>
        <div className="checkoutInfo">
          <h3>Что будет дальше</h3>
          {paymentStatus === "succeeded" ? (
            <>
              <p>В течение 15 минут мы подтвердим заказ по телефону.</p>
              <p>После передачи в доставку вы получите трек-номер.</p>
            </>
          ) : null}
          {paymentStatus === "pending" ? (
            <>
              <p>Оплата еще обрабатывается. Мы уведомим вас после подтверждения платежа.</p>
              <p>Если статус не изменился в течение 15 минут, свяжитесь с нами.</p>
            </>
          ) : null}
          {paymentStatus === "failed" ? (
            <>
              <p className="errorText">Платеж не завершен. Заказ сохранен, но требует повторной оплаты.</p>
              <p>Вы можете вернуться в checkout и оформить заказ повторно.</p>
            </>
          ) : null}
          <p>
            Поддержка:{" "}
            <a className="linkAccent" href="tel:+79000000000">
              +7 (900) 000-00-00
            </a>
          </p>
        </div>
        <div className="actions">
          <Link className="button primary" href="/#catalog">
            Вернуться в каталог
          </Link>
          <Link className="button ghost" href="/checkout">
            {paymentStatus === "failed" ? "Повторить оформление" : "Оформить еще один заказ"}
          </Link>
        </div>
      </section>

      <section className="section">
        <h2>Вам также может понравиться</h2>
        <div className="grid">
          {recommendations.map((product) => (
            <article key={product.id} className="card">
              {product.imageUrl ? (
                <img className="cardImage" src={product.imageUrl} alt={product.name} />
              ) : null}
              <p className="cardTag">{product.category}</p>
              <h3>{product.name}</h3>
              <p className="price">{formatRub(product.priceRub)}</p>
              <Link className="button ghost" href="/#catalog">
                К товару
              </Link>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
