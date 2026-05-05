"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Product, formatRub } from "@/lib/products";

const ADMIN_PUBLIC_PATH = process.env.NEXT_PUBLIC_ADMIN_PATH || "/dashboard-ax7p9";
const ORDER_STATUSES = ["new", "processing", "completed", "cancelled"] as const;

type ProductForm = {
  name: string;
  category: string;
  description: string;
  priceRub: string;
  stockQty: string;
  imageUrl: string;
  bestseller: boolean;
};

const emptyForm: ProductForm = {
  name: "",
  category: "",
  description: "",
  priceRub: "",
  stockQty: "10",
  imageUrl: "",
  bestseller: false
};

type AdminOrderItem = {
  id: string;
  productId: string;
  productName: string;
  priceRub: number;
  quantity: number;
  lineTotalRub: number;
};

type AdminOrderHistory = {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  note: string | null;
  createdAt: number;
};

type AdminOrder = {
  id: string;
  orderNumber: string;
  status: (typeof ORDER_STATUSES)[number];
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerComment: string | null;
  consentVersion: string | null;
  consentAt: number | null;
  paymentStatus: "pending" | "succeeded" | "failed" | "cancelled" | null;
  totalRub: number;
  createdAt: number;
  items: AdminOrderItem[];
  history: AdminOrderHistory[];
  audit: Array<{
    id: string;
    action: string;
    adminUsername: string;
    createdAt: number;
  }>;
};

const statusLabel: Record<(typeof ORDER_STATUSES)[number], string> = {
  new: "Новый",
  processing: "В обработке",
  completed: "Завершен",
  cancelled: "Отменен"
};

const statusRank: Record<(typeof ORDER_STATUSES)[number], number> = {
  new: 0,
  processing: 1,
  completed: 2,
  cancelled: 3
};

const allowedTransitions: Record<(typeof ORDER_STATUSES)[number], (typeof ORDER_STATUSES)[number][]> = {
  new: ["processing", "cancelled"],
  processing: ["completed", "cancelled"],
  completed: [],
  cancelled: []
};

export default function AdminPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [activeTab, setActiveTab] = useState<"products" | "orders">("products");
  const [form, setForm] = useState<ProductForm>(emptyForm);
  const [isLoading, setIsLoading] = useState(true);
  const [isOrdersLoading, setIsOrdersLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [statusSavingId, setStatusSavingId] = useState<string | null>(null);
  const [orderStatusFilter, setOrderStatusFilter] = useState<"all" | (typeof ORDER_STATUSES)[number]>(
    "all"
  );
  const [orderDateSort, setOrderDateSort] = useState<"newest" | "oldest">("newest");
  const [orderStateSort, setOrderStateSort] = useState<"none" | "asc" | "desc">("none");
  const [orderSearch, setOrderSearch] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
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

    const loadOrders = async () => {
      try {
        const response = await fetch("/api/admin/orders", { cache: "no-store" });
        if (!response.ok) {
          throw new Error("Не удалось загрузить заказы");
        }
        const data = (await response.json()) as { orders: AdminOrder[] };
        setOrders(data.orders);
        if (data.orders.length > 0) {
          setSelectedOrderId((prev) => prev || data.orders[0].id);
        }
      } catch (e) {
        setError((prev) => prev || (e instanceof Error ? e.message : "Ошибка загрузки заказов"));
      } finally {
        setIsOrdersLoading(false);
      }
    };

    void loadProducts();
    void loadOrders();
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
    const stockQty = Number(form.stockQty);
    if (!Number.isFinite(stockQty) || stockQty < 0) {
      setError("Остаток должен быть целым числом не меньше 0.");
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
          stockQty: Math.floor(stockQty),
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
      stockQty: String(product.stockQty ?? 0),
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

  const updateOrderStatus = async (orderId: string, status: (typeof ORDER_STATUSES)[number]) => {
    setError("");
    setStatusSavingId(orderId);
    try {
      const response = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status })
      });
      if (!response.ok) {
        throw new Error("Не удалось обновить статус заказа");
      }
      const data = (await response.json()) as { order: AdminOrder };
      setOrders((prev) => prev.map((item) => (item.id === data.order.id ? data.order : item)));
      setSelectedOrderId(data.order.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка обновления заказа");
    } finally {
      setStatusSavingId(null);
    }
  };

  const exportOrderPersonalData = async (orderId: string) => {
    setError("");
    try {
      const response = await fetch(`/api/admin/orders/${orderId}/personal-data`);
      if (!response.ok) throw new Error("Не удалось выгрузить данные заказа.");
      const data = (await response.json()) as { export: unknown };
      const blob = new Blob([JSON.stringify(data.export, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `order-${orderId}-personal-data.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка экспорта данных");
    }
  };

  const eraseOrderPersonalData = async (orderId: string) => {
    setError("");
    if (!window.confirm("Стереть ПДн по этому заказу? Действие необратимо.")) return;
    try {
      const response = await fetch(`/api/admin/orders/${orderId}/personal-data`, {
        method: "DELETE"
      });
      if (!response.ok) throw new Error("Не удалось удалить ПДн заказа.");
      const data = (await response.json()) as { order: AdminOrder };
      setOrders((prev) => prev.map((item) => (item.id === data.order.id ? data.order : item)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка удаления ПДн");
    }
  };

  const anonymizeOldOrders = async () => {
    setError("");
    const raw = window.prompt("Анонимизировать заказы старше N дней", "180");
    if (!raw) return;
    const days = Number(raw);
    if (!Number.isFinite(days) || days <= 0) {
      setError("N должно быть числом больше 0.");
      return;
    }
    try {
      const response = await fetch("/api/admin/orders/anonymize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ days: Math.floor(days) })
      });
      if (!response.ok) throw new Error("Не удалось запустить анонимизацию.");
      const reload = await fetch("/api/admin/orders", { cache: "no-store" });
      if (reload.ok) {
        const payload = (await reload.json()) as { orders: AdminOrder[] };
        setOrders(payload.orders);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка анонимизации");
    }
  };

  const ordersTotal = useMemo(
    () => orders.reduce((sum, order) => sum + order.totalRub, 0),
    [orders]
  );

  const visibleOrders = useMemo(() => {
    const filteredByStatus =
      orderStatusFilter === "all"
        ? [...orders]
        : orders.filter((order) => order.status === orderStatusFilter);

    const search = orderSearch.trim().toLowerCase();
    const filtered =
      search.length === 0
        ? filteredByStatus
        : filteredByStatus.filter((order) => {
            return (
              order.orderNumber.toLowerCase().includes(search) ||
              order.customerName.toLowerCase().includes(search) ||
              order.customerPhone.toLowerCase().includes(search) ||
              order.id.toLowerCase().includes(search)
            );
          });

    filtered.sort((a, b) => {
      if (orderStateSort !== "none") {
        const diff = statusRank[a.status] - statusRank[b.status];
        if (diff !== 0) {
          return orderStateSort === "asc" ? diff : -diff;
        }
      }

      return orderDateSort === "newest" ? b.createdAt - a.createdAt : a.createdAt - b.createdAt;
    });

    return filtered;
  }, [orders, orderStatusFilter, orderDateSort, orderStateSort, orderSearch]);

  const selectedOrder =
    visibleOrders.find((order) => order.id === selectedOrderId) || visibleOrders[0] || null;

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

      <div className="adminTabs" role="tablist" aria-label="Разделы админки">
        <button
          className={`button ghost ${activeTab === "products" ? "activeStatus" : ""}`}
          type="button"
          role="tab"
          aria-selected={activeTab === "products"}
          onClick={() => setActiveTab("products")}
        >
          Товары
        </button>
        <button
          className={`button ghost ${activeTab === "orders" ? "activeStatus" : ""}`}
          type="button"
          role="tab"
          aria-selected={activeTab === "orders"}
          onClick={() => setActiveTab("orders")}
        >
          Заказы
        </button>
      </div>

      {activeTab === "products" ? (
        <>
          <form className="adminForm" onSubmit={onSubmit}>
            <label className="field">
              <span className="fieldLabel">Название</span>
              <input
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              />
            </label>
            <label className="field">
              <span className="fieldLabel">Категория</span>
              <input
                value={form.category}
                onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
              />
            </label>
            <label className="field">
              <span className="fieldLabel">Цена в рублях</span>
              <input
                type="number"
                value={form.priceRub}
                onChange={(e) => setForm((prev) => ({ ...prev, priceRub: e.target.value }))}
              />
            </label>
            <label className="field">
              <span className="fieldLabel">Остаток на складе</span>
              <input
                type="number"
                min={0}
                value={form.stockQty}
                onChange={(e) => setForm((prev) => ({ ...prev, stockQty: e.target.value }))}
              />
            </label>
            <label className="field">
              <span className="fieldLabel">Описание</span>
              <textarea
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              />
            </label>
            <label className="field">
              <span className="fieldLabel">URL фото</span>
              <input
                value={form.imageUrl}
                onChange={(e) => setForm((prev) => ({ ...prev, imageUrl: e.target.value }))}
              />
              <span className="fieldHint">Можно вставить URL вручную или загрузить файл ниже.</span>
            </label>
            <label className="field">
              <span className="fieldLabel">Загрузка изображения</span>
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
            </label>
            <label className="checkboxRow">
              <input
                type="checkbox"
                checked={form.bestseller}
                onChange={(e) => setForm((prev) => ({ ...prev, bestseller: e.target.checked }))}
              />
              Бестселлер
            </label>
            <button className="button primary" type="submit" disabled={isUploading}>
              {isUploading
                ? "Загружаем..."
                : editingId
                  ? "Сохранить изменения"
                  : "Добавить товар"}
            </button>
            {editingId ? (
              <button className="button ghost" type="button" onClick={cancelEdit}>
                Отменить редактирование
              </button>
            ) : null}
          </form>

          <div className="adminList">
            {products.map((product) => (
              <article key={product.id} className="card adminProductCard">
                <div className="adminProductBody">
                  {product.imageUrl ? (
                    <img className="cardImage" src={product.imageUrl} alt={product.name} />
                  ) : null}
                  <p className="cardTag">{product.category}</p>
                  <h3 className="productTitle">{product.name}</h3>
                  <p className="productDescription">{product.description}</p>
                  <p>Остаток: {product.stockQty ?? 0} шт.</p>
                  {product.bestseller ? <p className="bestseller">Бестселлер</p> : null}
                </div>
                <div className="adminProductFooter">
                  <p className="price">{formatRub(product.priceRub)}</p>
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
                    <button
                      className="button danger"
                      type="button"
                      onClick={() => removeProduct(product.id)}
                    >
                      Удалить
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </>
      ) : (
        <section className="adminOrdersSection">
          <h2>Заказы</h2>
          <p>
            Всего: <strong>{orders.length}</strong> | Сумма: <strong>{formatRub(ordersTotal)}</strong>
          </p>
          <button className="button ghost" type="button" onClick={anonymizeOldOrders}>
            Анонимизировать старые заказы
          </button>
          {isOrdersLoading ? <p>Загружаем заказы...</p> : null}
          {!isOrdersLoading && orders.length === 0 ? (
            <div className="emptyState">
              <p>Пока нет заказов. Новые заказы появятся после checkout.</p>
            </div>
          ) : null}

          <div className="orderFilters">
            <label className="field compactField">
              <span className="fieldLabel">Поиск заказа</span>
              <input
                placeholder="Номер, имя, телефон, ID"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
              />
            </label>
            <label className="field compactField">
              <span className="fieldLabel">Фильтр по статусу</span>
              <select
                value={orderStatusFilter}
                onChange={(e) =>
                  setOrderStatusFilter(e.target.value as "all" | (typeof ORDER_STATUSES)[number])
                }
              >
                <option value="all">Все</option>
                {ORDER_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {statusLabel[status]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field compactField">
              <span className="fieldLabel">Сортировка по дате</span>
              <select
                value={orderDateSort}
                onChange={(e) => setOrderDateSort(e.target.value as "newest" | "oldest")}
              >
                <option value="newest">Сначала новые</option>
                <option value="oldest">Сначала старые</option>
              </select>
            </label>
            <label className="field compactField">
              <span className="fieldLabel">Сортировка по состоянию</span>
              <select
                value={orderStateSort}
                onChange={(e) => setOrderStateSort(e.target.value as "none" | "asc" | "desc")}
              >
                <option value="none">Без сортировки</option>
                <option value="asc">По прогрессу: новый {"\u2192"} завершен</option>
                <option value="desc">По прогрессу: завершен {"\u2192"} новый</option>
              </select>
            </label>
          </div>

          {!isOrdersLoading && visibleOrders.length === 0 ? (
            <div className="emptyState">
              <p>По текущим фильтрам заказы не найдены.</p>
            </div>
          ) : null}

          <div className="ordersWorkspace">
            <div className="ordersListPanel">
              <h3>Список заказов</h3>
              <div className="ordersList">
                {visibleOrders.map((order) => (
                  <button
                    key={order.id}
                    type="button"
                    className={`orderListItem ${selectedOrder?.id === order.id ? "orderListItemActive" : ""}`}
                    onClick={() => setSelectedOrderId(order.id)}
                  >
                    <p className="cardTag">{order.orderNumber}</p>
                    <p>{order.customerName}</p>
                    <p>{new Date(order.createdAt).toLocaleString("ru-RU")}</p>
                    <p>{formatRub(order.totalRub)}</p>
                    <p>{statusLabel[order.status]}</p>
                  </button>
                ))}
              </div>
            </div>

            {selectedOrder ? (
              <article className="card orderDetailsCard">
                <p className="cardTag">{selectedOrder.orderNumber}</p>
                <h3>{selectedOrder.customerName}</h3>
                <p>{new Date(selectedOrder.createdAt).toLocaleString("ru-RU")}</p>
                <p>Телефон: {selectedOrder.customerPhone}</p>
                <p>Адрес: {selectedOrder.customerAddress}</p>
                {selectedOrder.customerComment ? (
                  <p>Комментарий: {selectedOrder.customerComment}</p>
                ) : null}
                <p>Версия согласия ПДн: {selectedOrder.consentVersion || "не зафиксирована"}</p>
                <p>
                  Дата согласия:{" "}
                  {selectedOrder.consentAt
                    ? new Date(selectedOrder.consentAt).toLocaleString("ru-RU")
                    : "не зафиксирована"}
                </p>
                <p className="price">{formatRub(selectedOrder.totalRub)}</p>
                <p>Оплата: {selectedOrder.paymentStatus || "не создана"}</p>
                <p>
                  Статус: <strong>{statusLabel[selectedOrder.status]}</strong>
                </p>
                <div className="statusButtons">
                  {ORDER_STATUSES.map((status) => (
                    <button
                      key={status}
                      className={`button ghost ${selectedOrder.status === status ? "activeStatus" : ""}`}
                      type="button"
                      disabled={
                        statusSavingId === selectedOrder.id ||
                        (selectedOrder.status !== status &&
                          !allowedTransitions[selectedOrder.status].includes(status))
                      }
                      onClick={() => updateOrderStatus(selectedOrder.id, status)}
                    >
                      {statusLabel[status]}
                    </button>
                  ))}
                </div>
                <div className="statusButtons">
                  <button
                    className="button ghost"
                    type="button"
                    onClick={() => exportOrderPersonalData(selectedOrder.id)}
                  >
                    Экспорт ПДн (JSON)
                  </button>
                  <button
                    className="button danger"
                    type="button"
                    onClick={() => eraseOrderPersonalData(selectedOrder.id)}
                  >
                    Стереть ПДн заказа
                  </button>
                </div>
                <div className="orderItemsList">
                  {selectedOrder.items.map((item) => (
                    <p key={item.id}>
                      {item.productName} x {item.quantity} = {formatRub(item.lineTotalRub)}
                    </p>
                  ))}
                </div>
                <div className="orderHistoryList">
                  <h4>История статусов</h4>
                  {selectedOrder.history.map((row) => (
                    <p key={row.id}>
                      {new Date(row.createdAt).toLocaleString("ru-RU")} :{" "}
                      {row.fromStatus ? statusLabel[row.fromStatus as (typeof ORDER_STATUSES)[number]] : "создан"}{" "}
                      {"\u2192"} {statusLabel[row.toStatus as (typeof ORDER_STATUSES)[number]]}
                      {row.note ? ` (${row.note})` : ""}
                    </p>
                  ))}
                </div>
                <div className="orderHistoryList">
                  <h4>Аудит админки</h4>
                  {selectedOrder.audit.length === 0 ? <p>Записей пока нет.</p> : null}
                  {selectedOrder.audit.map((row) => (
                    <p key={row.id}>
                      {new Date(row.createdAt).toLocaleString("ru-RU")} : {row.adminUsername} —{" "}
                      {row.action}
                    </p>
                  ))}
                </div>
              </article>
            ) : null}
          </div>
        </section>
      )}
    </main>
  );
}
