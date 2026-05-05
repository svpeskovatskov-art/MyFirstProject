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
  const recommendations = listProducts().slice(0, 3);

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
        <p>Мы свяжемся с вами для подтверждения доставки и деталей оплаты.</p>
        <div className="actions">
          <Link className="button primary" href="/#catalog">
            Вернуться в каталог
          </Link>
          <Link className="button ghost" href="/checkout">
            Оформить еще один заказ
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
