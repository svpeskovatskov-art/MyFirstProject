"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Product, formatRub } from "@/lib/products";

const ADMIN_PUBLIC_PATH = process.env.NEXT_PUBLIC_ADMIN_PATH || "/dashboard-ax7p9";

type ProductForm = {
  name: string;
  category: string;
  description: string;
  priceRub: string;
  imageUrl: string;
  bestseller: boolean;
};

const emptyForm: ProductForm = {
  name: "",
  category: "",
  description: "",
  priceRub: "",
  imageUrl: "",
  bestseller: false
};

export default function AdminPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [form, setForm] = useState<ProductForm>(emptyForm);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadProducts = async () => {
      try {
        const response = await fetch("/api/products", { cache: "no-store" });
        if (!response.ok) {
          throw new Error("Не удалось загрузить товары");
        }

        const data = (await response.json()) as { products: Product[] };
        setProducts(data.products);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Ошибка загрузки");
      } finally {
        setIsLoading(false);
      }
    };

    loadProducts();
  }, []);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    const price = Number(form.priceRub);
    if (
      !form.name.trim() ||
      !form.category.trim() ||
      !form.description.trim() ||
      Number.isNaN(price)
    ) {
      setError("Заполни все поля корректно.");
      return;
    }

    try {
      const response = await fetch(
        editingId ? `/api/products/${editingId}` : "/api/products",
        {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          category: form.category,
          description: form.description,
          priceRub: price,
          imageUrl: form.imageUrl || null,
          bestseller: form.bestseller
        })
      }
      );

      if (!response.ok) {
        throw new Error(editingId ? "Не удалось обновить товар" : "Не удалось добавить товар");
      }

      const data = (await response.json()) as { product: Product };
      if (editingId) {
        setProducts((prev) =>
          prev.map((item) => (item.id === editingId ? data.product : item))
        );
      } else {
        setProducts((prev) => [data.product, ...prev]);
      }

      setForm(emptyForm);
      setEditingId(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка сохранения");
    }
  };

  const total = useMemo(
    () => products.reduce((sum, product) => sum + product.priceRub, 0),
    [products]
  );

  const removeProduct = async (id: string) => {
    setError("");
    try {
      const response = await fetch(`/api/products/${id}`, { method: "DELETE" });
      if (!response.ok) {
        throw new Error("Не удалось удалить товар");
      }

      setProducts((prev) => prev.filter((item) => item.id !== id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка удаления");
    }
  };

  const uploadImage = async (file: File) => {
    setError("");
    setIsUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/upload", { method: "POST", body });
      if (!response.ok) {
        throw new Error("Не удалось загрузить изображение");
      }

      const data = (await response.json()) as { url: string };
      setForm((prev) => ({ ...prev, imageUrl: data.url }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка загрузки изображения");
    } finally {
      setIsUploading(false);
    }
  };

  const startEdit = (product: Product) => {
    setEditingId(product.id);
    setForm({
      name: product.name,
      category: product.category,
      description: product.description,
      priceRub: String(product.priceRub),
      imageUrl: product.imageUrl || "",
      bestseller: Boolean(product.bestseller)
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm(emptyForm);
  };

  const toggleBestseller = async (product: Product) => {
    setError("");
    try {
      const response = await fetch(`/api/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bestseller: !product.bestseller })
      });
      if (!response.ok) {
        throw new Error("Не удалось обновить статус бестселлера");
      }

      const data = (await response.json()) as { product: Product };
      setProducts((prev) => prev.map((item) => (item.id === data.product.id ? data.product : item)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка обновления");
    }
  };

  const logout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.href = `${ADMIN_PUBLIC_PATH}/login`;
  };

  return (
    <main className="page container section">
      <div className="adminTop">
        <h1>Админка товаров</h1>
        <div className="adminActions">
          <Link className="button ghost" href="/">
            На главную
          </Link>
          <button className="button ghost" type="button" onClick={logout}>
            Выйти
          </button>
        </div>
      </div>

      <p>
        Товаров: <strong>{products.length}</strong> | Суммарная стоимость:{" "}
        <strong>{formatRub(total)}</strong>
      </p>
      {isLoading ? <p>Загружаем товары...</p> : null}
      {error ? <p className="errorText">{error}</p> : null}

      <form className="adminForm" onSubmit={onSubmit}>
        <input
          placeholder="Название"
          value={form.name}
          onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
        />
        <input
          placeholder="Категория"
          value={form.category}
          onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
        />
        <input
          placeholder="Цена в рублях"
          type="number"
          value={form.priceRub}
          onChange={(e) => setForm((prev) => ({ ...prev, priceRub: e.target.value }))}
        />
        <textarea
          placeholder="Описание"
          value={form.description}
          onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
        />
        <input
          placeholder="URL фото (заполняется после загрузки)"
          value={form.imageUrl}
          onChange={(e) => setForm((prev) => ({ ...prev, imageUrl: e.target.value }))}
        />
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              void uploadImage(file);
            }
          }}
        />
        <label className="checkboxRow">
          <input
            type="checkbox"
            checked={form.bestseller}
            onChange={(e) => setForm((prev) => ({ ...prev, bestseller: e.target.checked }))}
          />
          Бестселлер
        </label>
        <button className="button primary" type="submit" disabled={isUploading}>
          {editingId ? "Сохранить изменения" : "Добавить товар"}
        </button>
        {editingId ? (
          <button className="button ghost" type="button" onClick={cancelEdit}>
            Отменить редактирование
          </button>
        ) : null}
        {isUploading ? <p>Загружаем изображение...</p> : null}
      </form>

      <div className="adminList">
        {products.map((product) => (
          <article key={product.id} className="card">
            {product.imageUrl ? (
              <img className="cardImage" src={product.imageUrl} alt={product.name} />
            ) : null}
            <p className="cardTag">{product.category}</p>
            <h3>{product.name}</h3>
            <p>{product.description}</p>
            <p className="price">{formatRub(product.priceRub)}</p>
            {product.bestseller ? <p className="bestseller">Бестселлер</p> : null}
            <div className="cardActions">
              <button
                className="button ghost"
                type="button"
                onClick={() => startEdit(product)}
              >
                Редактировать
              </button>
              <button
                className="button ghost"
                type="button"
                onClick={() => toggleBestseller(product)}
              >
                {product.bestseller ? "Снять бестселлер" : "Сделать бестселлером"}
              </button>
            </div>
            <button
              className="button danger"
              type="button"
              onClick={() => removeProduct(product.id)}
            >
              Удалить
            </button>
          </article>
        ))}
      </div>
    </main>
  );
}
