import type { Metadata } from "next";
import { listProducts } from "@/lib/product-repository";
import CartLink from "@/components/cart-link";
import CatalogSection from "@/components/catalog-section";

export const metadata: Metadata = {
  title: "Главная",
  description:
    "Купить авторские ювелирные украшения ручной работы: каталог, бестселлеры и заказ персонального дизайна."
};

export default function HomePage() {
  const products = listProducts();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Store",
    name: "Aurora Handmade",
    description: "Магазин украшений ручной работы",
    telephone: "+7-900-000-00-00",
    areaServed: "RU",
    makesOffer: products.map((item) => ({
      "@type": "Offer",
      itemOffered: {
        "@type": "Product",
        name: item.name,
        description: item.description,
        image: item.imageUrl || undefined
      },
      priceCurrency: "RUB",
      price: item.priceRub
    }))
  };

  return (
    <main className="page">
      <header className="header">
        <div className="container headerRow">
          <p className="logo">Aurora Handmade</p>
          <nav className="nav">
            <a href="#catalog">Каталог</a>
            <a href="#benefits">Преимущества</a>
            <a href="#order">Заказ</a>
          </nav>
          <CartLink />
        </div>
      </header>

      <section className="hero container">
        <div>
          <p className="badge">Украшения с характером</p>
          <h1>Ручная работа, которая подчеркивает твою индивидуальность</h1>
          <p className="lead">
            Создаем лимитированные коллекции из жемчуга, натуральных камней и
            премиальной фурнитуры. Каждое изделие собирается вручную.
          </p>
          <div className="actions">
            <a className="button primary" href="#catalog">
              Смотреть каталог
            </a>
            <a className="button ghost" href="#order">
              Оставить заявку
            </a>
          </div>
        </div>
      </section>

      <CatalogSection products={products} />

      <section id="benefits" className="section sectionAccent">
        <div className="container">
          <h2>Почему выбирают нас</h2>
          <ul className="list">
            <li>Ручная работа и лимитированные партии</li>
            <li>Гипоаллергенные материалы</li>
            <li>Персонализация под клиента</li>
            <li>Подарочная упаковка и доставка по России</li>
          </ul>
        </div>
      </section>

      <section id="order" className="container section">
        <h2>Оформить заказ</h2>
        <p>Перейдите в корзину, заполните данные и подтвердите заказ.</p>
        <a className="button primary" href="/checkout">
          Перейти к checkout
        </a>
      </section>

      <footer className="section sectionAccent">
        <div className="container">
          <p>
            <a className="linkAccent" href="/privacy-policy">
              Политика конфиденциальности
            </a>{" "}
            {" | "}
            <a className="linkAccent" href="/personal-data-consent">
              Согласие на обработку ПДн
            </a>
          </p>
          <p className="fieldHint">Черновые версии документов, требуется проверка юристом.</p>
        </div>
      </footer>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
    </main>
  );
}
