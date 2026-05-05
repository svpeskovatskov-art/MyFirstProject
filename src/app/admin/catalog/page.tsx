"use client";

import { useEffect, useMemo, useState } from "react";
import AdminNav from "@/components/admin-nav";
import { Product, formatRub } from "@/lib/products";

type EditableRow = {
  name: string;
  category: string;
  description: string;
  priceRub: string;
  stockQty: string;
  imageUrl: string;
  bestseller: boolean;
};

const toEditable = (product: Product): EditableRow => ({
  name: product.name,
  category: product.category,
  description: product.description,
  priceRub: String(product.priceRub),
  stockQty: String(product.stockQty ?? 0),
  imageUrl: product.imageUrl || "",
  bestseller: Boolean(product.bestseller)
});

const emptyNewRow: EditableRow = {
  name: "",
  category: "",
  description: "",
  priceRub: "",
  stockQty: "10",
  imageUrl: "",
  bestseller: false
};

export default function AdminCatalogPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [drafts, setDrafts] = useState<Record<string, EditableRow>>({});
  const [newRow, setNewRow] = useState<EditableRow>(emptyNewRow);
  const [savingIds, setSavingIds] = useState<Record<string, boolean>>({});
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const response = await fetch("/api/products", { cache: "no-store" });
        if (!response.ok) throw new Error("Не удалось загрузить товары.");
        const data = (await response.json()) as { products: Product[] };
        setProducts(data.products);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Ошибка загрузки товаров.");
      } finally {
        setIsLoading(false);
      }
    };
    void load();
  }, []);

  const total = useMemo(
    () => products.reduce((sum, product) => sum + product.priceRub, 0),
    [products]
  );

  const setDraftField = (id: string, patch: Partial<EditableRow>) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: { ...(prev[id] || toEditable(products.find((p) => p.id === id) as Product)), ...patch }
    }));
  };

  const cancelRow = (id: string) => {
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const saveRow = async (id: string) => {
    setError("");
    const base = products.find((product) => product.id === id);
    const draft = drafts[id];
    if (!base || !draft) return;

    const priceRub = Number(draft.priceRub);
    const stockQty = Number(draft.stockQty);
    if (!draft.name.trim() || !draft.category.trim() || !draft.description.trim()) {
      setError("Название, категория и описание обязательны.");
      return;
    }
    if (!Number.isFinite(priceRub) || priceRub <= 0) {
      setError("Цена должна быть числом больше 0.");
      return;
    }
    if (!Number.isFinite(stockQty) || stockQty < 0) {
      setError("Остаток должен быть числом не меньше 0.");
      return;
    }

    setSavingIds((prev) => ({ ...prev, [id]: true }));
    try {
      const response = await fetch(`/api/products/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: draft.name.trim(),
          category: draft.category.trim(),
          description: draft.description.trim(),
          priceRub: Math.round(priceRub),
          stockQty: Math.floor(stockQty),
          imageUrl: draft.imageUrl || null,
          bestseller: draft.bestseller
        })
      });
      if (!response.ok) throw new Error("Не удалось сохранить строку товара.");
      const data = (await response.json()) as { product: Product };
      setProducts((prev) => prev.map((item) => (item.id === id ? data.product : item)));
      cancelRow(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка сохранения.");
    } finally {
      setSavingIds((prev) => ({ ...prev, [id]: false }));
    }
  };

  const removeRow = async (id: string) => {
    setError("");
    if (!window.confirm("Удалить товар?")) return;
    try {
      const response = await fetch(`/api/products/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Не удалось удалить товар.");
      setProducts((prev) => prev.filter((item) => item.id !== id));
      cancelRow(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка удаления.");
    }
  };

  const createProduct = async () => {
    setError("");
    const priceRub = Number(newRow.priceRub);
    const stockQty = Number(newRow.stockQty);
    if (!newRow.name.trim() || !newRow.category.trim() || !newRow.description.trim()) {
      setError("Для нового товара заполните название, категорию и описание.");
      return;
    }
    if (!Number.isFinite(priceRub) || priceRub <= 0) {
      setError("Цена нового товара должна быть больше 0.");
      return;
    }
    if (!Number.isFinite(stockQty) || stockQty < 0) {
      setError("Остаток нового товара не может быть отрицательным.");
      return;
    }

    setIsCreating(true);
    try {
      const response = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newRow.name.trim(),
          category: newRow.category.trim(),
          description: newRow.description.trim(),
          priceRub: Math.round(priceRub),
          stockQty: Math.floor(stockQty),
          imageUrl: newRow.imageUrl || null,
          bestseller: newRow.bestseller
        })
      });
      if (!response.ok) throw new Error("Не удалось создать товар.");
      const data = (await response.json()) as { product: Product };
      setProducts((prev) => [data.product, ...prev]);
      setNewRow(emptyNewRow);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка создания товара.");
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <main className="page container section">
      <AdminNav />
      <p>
        Товаров: <strong>{products.length}</strong> | Суммарная стоимость:{" "}
        <strong>{formatRub(total)}</strong>
      </p>
      {isLoading ? <p>Загружаем каталог...</p> : null}
      {error ? <p className="errorText">{error}</p> : null}

      <div className="card">
        <h2>Каталог (inline-редактирование)</h2>
        <div className="catalogTableWrap">
          <table className="catalogTable">
            <thead>
              <tr>
                <th>Название</th>
                <th>Категория</th>
                <th>Цена</th>
                <th>Остаток</th>
                <th>Бестселлер</th>
                <th>URL фото</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              <tr className="newProductRow">
                <td>
                  <input
                    value={newRow.name}
                    onChange={(e) => setNewRow((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="Новый товар"
                  />
                  <textarea
                    value={newRow.description}
                    onChange={(e) =>
                      setNewRow((prev) => ({ ...prev, description: e.target.value }))
                    }
                    placeholder="Описание"
                  />
                </td>
                <td>
                  <input
                    value={newRow.category}
                    onChange={(e) => setNewRow((prev) => ({ ...prev, category: e.target.value }))}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    value={newRow.priceRub}
                    onChange={(e) => setNewRow((prev) => ({ ...prev, priceRub: e.target.value }))}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    min={0}
                    value={newRow.stockQty}
                    onChange={(e) => setNewRow((prev) => ({ ...prev, stockQty: e.target.value }))}
                  />
                </td>
                <td>
                  <input
                    type="checkbox"
                    checked={newRow.bestseller}
                    onChange={(e) =>
                      setNewRow((prev) => ({ ...prev, bestseller: e.target.checked }))
                    }
                  />
                </td>
                <td>
                  <input
                    value={newRow.imageUrl}
                    onChange={(e) => setNewRow((prev) => ({ ...prev, imageUrl: e.target.value }))}
                  />
                </td>
                <td>
                  <button className="button primary" type="button" onClick={createProduct} disabled={isCreating}>
                    {isCreating ? "..." : "Добавить"}
                  </button>
                </td>
              </tr>

              {products.map((product) => {
                const draft = drafts[product.id] || toEditable(product);
                const isDirty = Boolean(drafts[product.id]);
                return (
                  <tr key={product.id}>
                    <td>
                      <input
                        value={draft.name}
                        onChange={(e) => setDraftField(product.id, { name: e.target.value })}
                      />
                      <textarea
                        value={draft.description}
                        onChange={(e) => setDraftField(product.id, { description: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        value={draft.category}
                        onChange={(e) => setDraftField(product.id, { category: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        value={draft.priceRub}
                        onChange={(e) => setDraftField(product.id, { priceRub: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        value={draft.stockQty}
                        onChange={(e) => setDraftField(product.id, { stockQty: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        checked={draft.bestseller}
                        onChange={(e) => setDraftField(product.id, { bestseller: e.target.checked })}
                      />
                    </td>
                    <td>
                      <input
                        value={draft.imageUrl}
                        onChange={(e) => setDraftField(product.id, { imageUrl: e.target.value })}
                      />
                    </td>
                    <td>
                      <div className="rowActions">
                        <button
                          className="button primary"
                          type="button"
                          disabled={!isDirty || savingIds[product.id]}
                          onClick={() => saveRow(product.id)}
                        >
                          {savingIds[product.id] ? "..." : "Сохранить"}
                        </button>
                        <button
                          className="button ghost"
                          type="button"
                          disabled={!isDirty}
                          onClick={() => cancelRow(product.id)}
                        >
                          Отменить
                        </button>
                        <button className="button danger" type="button" onClick={() => removeRow(product.id)}>
                          Удалить
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
