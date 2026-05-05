"use client";

import { useMemo, useState } from "react";
import AddToCartButton from "@/components/add-to-cart-button";
import { Product, formatRub } from "@/lib/products";

type Props = {
  products: Product[];
};

const badgeLabel = (product: Product) => {
  if (product.isNew) return "Новинка";
  if (product.bestseller) return "Бестселлер";
  return null;
};

export default function CatalogSection({ products }: Props) {
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sortMode, setSortMode] = useState<"newest" | "priceAsc" | "priceDesc">("newest");

  const categories = useMemo(() => {
    return ["all", ...Array.from(new Set(products.map((product) => product.category)))];
  }, [products]);

  const visibleProducts = useMemo(() => {
    const filtered =
      categoryFilter === "all"
        ? [...products]
        : products.filter((product) => product.category === categoryFilter);

    if (sortMode === "priceAsc") {
      filtered.sort((a, b) => a.priceRub - b.priceRub);
    } else if (sortMode === "priceDesc") {
      filtered.sort((a, b) => b.priceRub - a.priceRub);
    } else {
      filtered.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }

    return filtered;
  }, [products, categoryFilter, sortMode]);

  return (
    <section id="catalog" className="container section">
      <h2>Популярные украшения</h2>
      <div className="catalogTools">
        <label className="field compactField">
          <span className="fieldLabel">Категория</span>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            {categories.map((category) => (
              <option key={category} value={category}>
                {category === "all" ? "Все категории" : category}
              </option>
            ))}
          </select>
        </label>
        <label className="field compactField">
          <span className="fieldLabel">Сортировка</span>
          <select
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as "newest" | "priceAsc" | "priceDesc")}
          >
            <option value="newest">Сначала новые</option>
            <option value="priceAsc">Сначала дешевле</option>
            <option value="priceDesc">Сначала дороже</option>
          </select>
        </label>
      </div>

      {visibleProducts.length === 0 ? (
        <div className="emptyState">
          <p>По выбранным фильтрам товары не найдены.</p>
        </div>
      ) : null}

      <div className="grid">
        {visibleProducts.map((product) => (
          <article key={product.id} className="card productCard">
            <div className="productCardBody">
              {product.imageUrl ? (
                <img className="cardImage" src={product.imageUrl} alt={product.name} />
              ) : null}
              <p className="cardTag">{product.category}</p>
              <h3 className="productTitle">{product.name}</h3>
              <p className="productDescription">{product.description}</p>
              {badgeLabel(product) ? <p className="bestseller">{badgeLabel(product)}</p> : null}
              {(product.stockQty || 0) <= 0 ? <p className="errorText">Нет в наличии</p> : null}
            </div>
            <div className="productCardFooter">
              <p className="price">{formatRub(product.priceRub)}</p>
              <AddToCartButton productId={product.id} disabled={(product.stockQty || 0) <= 0} />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
